"use client";
import Link from "next/link";
import { BackLink } from "@/components/page-head";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PackageQuote, PackageView } from "@rentsathi/shared";
import { api, ApiRequestError } from "@/lib/api";
import { cityLabel, fmt, mediaUrl, money, pkDateTime, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, PageLoading, Pill } from "@/components/ui";
import { EquipmentImage } from "@/components/equipment-image";
import { Row } from "@/components/availability";
import { defaultWin, WindowPicker, winQuery, winRange, type Win } from "@/components/window-picker";
import { checkoutHref } from "@/lib/booking";

type Availability = {
  ok: boolean;
  components: { listingId: string; needed: number; free: number; ok: boolean }[];
  quote: PackageQuote;
  nextSlot: string | null;
};

export default function PackagePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const [win, setWin] = useState<Win>(defaultWin);
  const [extras, setExtras] = useState<string[]>([]);
  const [asked, setAsked] = useState<string | null>(null);

  const p = useQuery({
    queryKey: ["package", slug],
    queryFn: () => api<PackageView>(`/packages/${encodeURIComponent(slug)}`),
    retry: (n, e) => !(e instanceof ApiRequestError && e.status === 404) && n < 2,
  });
  const a = useQuery({
    queryKey: ["package-availability", slug, asked],
    enabled: asked !== null,
    queryFn: () => api<Availability>(`/packages/${encodeURIComponent(slug)}/availability?${asked}`),
  });

  if (p.isPending) return <PageLoading label={t("common.loading")} />;
  if (p.isError) {
    const gone = p.error instanceof ApiRequestError && p.error.status === 404;
    return (
      <Card className="space-y-3">
        <p>{gone ? t("pkg.notFound") : t("search.error")}</p>
        {!gone && <Button variant="ghost" onClick={() => p.refetch()}>{t("common.retry")}</Button>}
        <Link href="/" className="block text-primary underline">{t("detail.back")}</Link>
      </Card>
    );
  }

  const k = p.data;
  const required = k.components.filter((c) => !c.optional);
  const optional = k.components.filter((c) => c.optional);
  const check = (w = win, x = extras) => setAsked(`${winQuery(w)}${x.length ? `&extras=${x.join(",")}` : ""}`);
  const nameOf = (id: string) => {
    const c = k.components.find((x) => x.listing.id === id);
    return c ? titleOf(c.listing, locale) : "";
  };
  const jumpTo = (iso: string) => {
    // Move the picker to the suggested start (Pakistan time) and check again.
    const local = new Date(Math.ceil(new Date(iso).getTime() / 1_800_000) * 1_800_000 + 5 * 3_600_000);
    const next = { ...win, date: local.toISOString().slice(0, 10), hour: local.getUTCHours() + local.getUTCMinutes() / 60 };
    setWin(next);
    check(next);
  };

  return (
    <div className="space-y-5">
      <BackLink href="/">{t("nav.explore")}</BackLink>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2.5 text-sm font-semibold text-primary">{t("pkg.kits")}
          {k.discountBps > 0 && <Pill className="bg-highlight text-highlight-fg">{fmt(t("pkg.off"), { p: k.discountBps / 100 })}</Pill>}
        </div>
        <h1 dir="auto" className="rs-title text-start">{titleOf(k, locale)}</h1>
        <p className="text-sm text-muted"><bdi>{k.area}</bdi>, {cityLabel(k.city, locale)} · {fmt(t("pkg.byOwner"), { owner: k.ownerName })}</p>
        {k.description && <p className="max-w-[68ch] pt-1 leading-relaxed">{k.description}</p>}
      </header>
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10">
        <section aria-labelledby="included" className="space-y-5">
          <h2 id="included" className="rs-section-title">{t("pkg.included")}</h2>
          <ul className="grid gap-5 sm:grid-cols-2">
            {required.map((c) => <Component key={c.listing.id} c={c} short={a.data?.components.find((x) => x.listingId === c.listing.id)} />)}
          </ul>
          {optional.length > 0 && (
            <fieldset className="space-y-2.5">
              <legend className="rs-section-title">{t("pkg.extras")}</legend>
              {optional.map((c) => (
                <label key={c.listing.id} className="rs-choice">
                  <input type="checkbox" checked={extras.includes(c.listing.id)}
                    onChange={(e) => {
                      const x = e.target.checked ? [...extras, c.listing.id] : extras.filter((id) => id !== c.listing.id);
                      setExtras(x);
                      if (asked !== null) check(win, x);
                    }} />
                  <span className="flex-1 font-semibold">{c.quantity} × {titleOf(c.listing, locale)}</span>
                  {c.listing.dailyRate && <span className="text-sm text-muted" dir="ltr">{money(c.listing.dailyRate)} {t("card.perDay")}</span>}
                </label>
              ))}
            </fieldset>
          )}
        </section>

        <aside className="space-y-3 lg:sticky lg:top-24">
          <Card className="space-y-5 shadow-lift">
            <WindowPicker value={win} onChange={(w) => { setWin(w); setAsked(null); }} />
            <Button variant={a.data?.ok ? "ghost" : "primary"} size="large" className="w-full" onClick={() => check()}>{t("when.check")}</Button>
            {a.isFetching && <p className="text-sm text-muted">{t("common.loading")}</p>}
            {a.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => a.refetch()}>{t("common.retry")}</Button></Alert>}
            {a.data && !a.isFetching && (
              <div className="space-y-3" aria-live="polite">
                {a.data.ok ? <Alert tone="success">{t("pkg.allFit")}</Alert> : (
                  <Alert tone="pending">
                    <ul className="space-y-1">
                      {a.data.components.filter((c) => !c.ok).map((c) => (
                        <li key={c.listingId}>{fmt(t("pkg.short"), { item: nameOf(c.listingId), need: c.needed, free: c.free })}</li>
                      ))}
                    </ul>
                    {a.data.nextSlot ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span>{fmt(t("pkg.next"), { when: pkDateTime(a.data.nextSlot, locale) })}</span>
                        <Button variant="ghost" onClick={() => jumpTo(a.data!.nextSlot!)}>{t("pkg.useNext")}</Button>
                      </div>
                    ) : <p className="mt-2">{t("pkg.noNext")}</p>}
                  </Alert>
                )}
                <dl className="space-y-2 text-sm">
                  {a.data.quote.lines.map((l) => (
                    <Row key={l.listingId} label={`${l.quantity} × ${nameOf(l.listingId)}`} value={money(l.rent)} />
                  ))}
                  {a.data.quote.discount > 0 && <Row label={t("price.discount")} value={`− ${money(a.data.quote.discount)}`} />}
                  <Row label={t("price.rent")} value={money(a.data.quote.rentAfterDiscount)} />
                  <Row label={t("price.deposit")} value={money(a.data.quote.deposit)} />
                  <Row strong label={t("price.totalDue")} value={money(a.data.quote.rentAfterDiscount + a.data.quote.deposit)} />
                </dl>
                <p className="text-xs text-muted">{t("pkg.depositNote")} {t("price.note")}</p>
              </div>
            )}
            {a.data?.ok && !a.isFetching
              ? <Button asChild size="large" className="w-full"><Link href={checkoutHref({ pkg: k.slug, extras, ...winRange(win) })}>{t("detail.reserve")}</Link></Button>
              : <p className="text-center text-xs text-muted">{t("detail.reserveHint")}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Component({ c, short }: { c: PackageView["components"][number]; short?: { ok: boolean } }) {
  const { t, locale } = useI18n();
  const photo = mediaUrl(c.listing.photo, c.listing.slug);
  return (
    <li className={`overflow-hidden rounded-2xl border bg-surface ${short && !short.ok ? "border-pending" : "border-line"}`}>
      <div className="relative aspect-[16/10] bg-accent"><EquipmentImage src={photo} sizes="(min-width: 640px) 24rem, 92vw" /></div>
      <div className="space-y-1 p-4">
        <Link href={`/equipment/${c.listing.slug}`} className="font-heading font-bold hover:text-primary">
          <span dir="ltr">{c.quantity} ×</span> {titleOf(c.listing, locale)}
        </Link>
        <p className="text-sm text-muted">
          {c.listing.dailyRate && <span dir="ltr">{money(c.listing.dailyRate)} {t("card.perDay")} · </span>}
          {t("card.deposit")}: <span dir="ltr">{money(c.listing.deposit)}</span>
        </p>
      </div>
    </li>
  );
}
