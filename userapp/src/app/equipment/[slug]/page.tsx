"use client";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";
import { Check, Heart, MapPin } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListingDetail } from "@rentsathi/shared";
import { api, ApiRequestError } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { checkoutHref } from "@/lib/booking";
import { cityLabel, duration, mediaUrl, money, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { AvailabilityCheck, CompareButton } from "@/components/availability";
import { useRecordListing } from "@/lib/recent";
import { useCompare } from "@/lib/compare";
import { selectedWindow } from "@/components/search-dates";
import { BackLink } from "@/components/page-head";
import { EquipmentGallery } from "@/components/equipment-gallery";
import { CardSkeleton } from "@/components/listing-card";
import { winRange, type Win } from "@/components/window-picker";
import { fmt } from "@/lib/format";

export default function EquipmentPage() {
  return <Suspense fallback={<CardSkeleton />}><Equipment /></Suspense>;
}

function Equipment() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const qc = useQueryClient();
  const params = useSearchParams();
  const initialWindow = selectedWindow(params.get("start"), params.get("end"));
  const selectionKey = `${slug}?${params}`;
  const [selection, setSelection] = useState<{ key: string; window: Win } | null>(null);
  const window = selection?.key === selectionKey ? selection.window : initialWindow;

  const q = useQuery({
    queryKey: ["listing", slug],
    queryFn: () => api<ListingDetail>(`/listings/${encodeURIComponent(slug)}`),
    retry: (n, e) => !(e instanceof ApiRequestError && e.status === 404) && n < 2,
  });

  useRecordListing(q.data?.slug);

  const save = useMutation({
    mutationFn: (on: boolean) => api(`/me/favorites/${q.data!.id}`, { method: on ? "PUT" : "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["listing", slug] });
      qc.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  if (q.isPending) return <div className="grid gap-8 md:grid-cols-2" aria-busy="true"><CardSkeleton /><CardSkeleton /></div>;
  if (q.isError) {
    const gone = q.error instanceof ApiRequestError && q.error.status === 404;
    return (
      <Card className="space-y-3">
        <p>{gone ? (q.error.message || t("detail.notFound")) : t("search.error")}</p>
        {!gone && <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button>}
        <Link href="/search" className="block text-primary underline">{t("detail.back")}</Link>
      </Card>
    );
  }

  const l = q.data;
  const photos = l.photos.map((p) => mediaUrl(p, l.slug)!);
  const toggleSave = () => {
    if (!me.data) return router.push(`/auth?next=${encodeURIComponent(params.size ? `${path}?${params}` : path)}`);
    save.mutate(!l.saved);
  };
  const specs = Object.entries(l.specs);

  const saveLabel = <><Heart size={17} aria-hidden className={l.saved ? "fill-primary text-primary" : ""} />{t(l.saved ? "detail.saved" : "detail.save")}</>;

  return (
    <div className="space-y-5 pb-20 md:pb-0">
      <BackLink href={params.size ? `/search?${params}` : "/search"}>{t("detail.back")}</BackLink>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          {l.category && <p className="text-sm font-semibold text-primary">{locale === "ur" ? l.category.nameUr : l.category.nameEn}</p>}
          <h1 dir="auto" className="rs-title text-start">{titleOf(l, locale)}</h1>
          <p className="flex items-start gap-1.5 text-sm text-muted"><MapPin size={15} className="mt-0.5 shrink-0" aria-hidden /><span><bdi>{l.area}</bdi>, {cityLabel(l.city, locale)} · {t("detail.location")}</span></p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <Button variant="ghost" className="hidden md:inline-flex" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved}>{saveLabel}</Button>
          <CompareButton id={l.id} />
          <CompareLink />
        </div>
      </header>
      {save.isError && <Alert tone="error">{t("card.saveError")}</Alert>}

      <div className="grid min-w-0 items-start gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <EquipmentGallery photos={photos} title={titleOf(l, locale)} />

        <section aria-label={t("detail.reserve")} className="rs-panel min-w-0 space-y-5 shadow-lift lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div>
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              {l.dailyRate && <span><strong className="font-heading text-2xl font-extrabold tracking-tight"><bdi>{money(l.dailyRate)}</bdi></strong> <span className="text-muted">{t("card.perDay")}</span></span>}
              {l.hourlyRate && <span className={l.dailyRate ? "text-sm" : ""}><strong className={l.dailyRate ? "" : "font-heading text-2xl font-extrabold tracking-tight"}><bdi>{money(l.hourlyRate)}</bdi></strong> <span className="text-muted">{t("card.perHour")}</span></span>}
            </p>
            <p className="mt-1.5 text-sm text-muted">{t("card.deposit")}: <bdi className="font-semibold text-ink">{money(l.deposit)}</bdi></p>
          </div>
          <div className="border-t border-line pt-5">
            <AvailabilityCheck key={selectionKey} slug={l.slug} initialWindow={initialWindow ?? undefined}
              onWindowChange={(window) => setSelection({ key: selectionKey, window })} />
          </div>
          <div className="hidden md:block"><ReserveButton slug={l.slug} window={window} /></div>
        </section>

        <div className="min-w-0 divide-y divide-line [&>section]:py-7 [&>section:first-child]:pt-0">
          {l.description && <section><p className="max-w-[68ch] leading-relaxed whitespace-pre-line">{l.description}</p></section>}
          {specs.length > 0 && (
            <section>
              <h2 className="rs-section-title">{t("detail.specs")}</h2>
              <dl className="rs-facts grid gap-x-10 sm:grid-cols-2">
                {specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </section>
          )}
          {l.accessories.length > 0 && (
            <section>
              <h2 className="rs-section-title">{t("detail.included")}</h2>
              <ul className="grid gap-3 sm:grid-cols-2">{l.accessories.map((a) => <li key={a} className="flex items-start gap-2.5"><Check size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden />{a}</li>)}</ul>
            </section>
          )}
          <section>
            <h2 className="rs-section-title">{t("detail.policies")}</h2>
            <dl className="rs-facts grid gap-x-10 sm:grid-cols-2">
              <div><dt>{t("detail.minDuration")}</dt><dd>{duration(l.minDurationMinutes, t)}</dd></div>
              <div><dt>{t("detail.deliveryFee")}</dt><dd>{l.delivery ? <bdi>{money(l.deliveryFee)}</bdi> : t("detail.pickupOnly")}</dd></div>
              <div><dt>{t("detail.units")}</dt><dd><bdi>{l.unitCount}</bdi></dd></div>
            </dl>
          </section>
          <section className="flex items-center gap-4">
            <span className="grid size-13 shrink-0 place-items-center rounded-full bg-secondary font-heading text-lg font-bold text-secondary-fg" aria-hidden>{l.ownerName.slice(0, 1).toUpperCase()}</span>
            <div className="min-w-0">
              <h2 className="text-sm font-medium text-muted">{t("detail.owner")}</h2>
              <p className="font-semibold">{l.ownerName} · {l.ownerType === "BUSINESS" ? t("detail.business") : t("detail.individual")}</p>
            </div>
          </section>
        </div>
      </div>

      {/* Sticky action bar on phones */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-10 flex items-start gap-2 border-t border-line bg-surface p-3 md:hidden">
        <ReserveButton slug={l.slug} window={window} />
        <Button variant="ghost" size="icon" className="size-12" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved} aria-label={t(l.saved ? "saved.remove" : "detail.save")}><Heart size={18} aria-hidden className={l.saved ? "fill-primary text-primary" : ""} /></Button>
      </div>
    </div>
  );
}

/** Opens checkout for this listing; the time can still be changed there. */
function ReserveButton({ slug, window }: { slug: string; window: Win | null }) {
  const noteId = useId();
  const { t } = useI18n();
  return (
    <div className="flex-1">
      <Button asChild size="large" className="w-full"><Link href={checkoutHref({ listing: slug, ...(window ? winRange(window) : {}) })} aria-describedby={noteId}>{t("detail.reserve")}</Link></Button>
      <p id={noteId} className="mt-1.5 text-center text-xs text-muted">{t("detail.reserveHint")}</p>
    </div>
  );
}

function CompareLink() {
  const { t } = useI18n();
  const c = useCompare();
  if (!c.ids.length) return null;
  return <Button asChild variant="link" className="px-2"><Link href={`/compare?ids=${c.ids.join(",")}`}>{fmt(t("compare.open"), { n: c.ids.length })}</Link></Button>;
}
