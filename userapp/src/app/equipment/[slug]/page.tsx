"use client";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";
import { ArrowLeft, Heart } from "lucide-react";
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

  if (q.isPending) return <div className="grid gap-5 md:grid-cols-2" aria-busy="true"><CardSkeleton /><CardSkeleton /></div>;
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

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <Link href={params.size ? `/search?${params}` : "/search"} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft size={17} className="rtl:-scale-x-100" aria-hidden />{t("detail.back")}</Link>

      <header className="rs-detail-heading">
            {l.category && <p className="text-sm text-primary">{locale === "ur" ? l.category.nameUr : l.category.nameEn}</p>}
            <h1 dir="auto" className="rs-title text-start text-3xl font-semibold tracking-tight sm:text-4xl">{titleOf(l, locale)}</h1>
            <p className="text-muted"><bdi>{l.area}</bdi>, {cityLabel(l.city, locale)}</p>
            <p className="text-xs text-muted">{t("detail.location")}</p>
      </header>


      <div className="rs-detail-layout grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(19rem,.7fr)] lg:gap-9">
        <EquipmentGallery photos={photos} title={titleOf(l, locale)} />
        <section className="rs-detail-booking min-w-0 space-y-4 lg:sticky lg:top-5 lg:self-start">
          <Card className="rs-rates">
            {l.hourlyRate && <p className="text-lg"><strong ><bdi>{money(l.hourlyRate)}</bdi></strong> {t("card.perHour")}</p>}
            {l.dailyRate && <p className="text-lg"><strong ><bdi>{money(l.dailyRate)}</bdi></strong> {t("card.perDay")}</p>}
            <p>{t("card.deposit")}: <span dir="ltr">{money(l.deposit)}</span></p>
          </Card>

          <AvailabilityCheck key={selectionKey} slug={l.slug} initialWindow={initialWindow ?? undefined}
            onWindowChange={(window) => setSelection({ key: selectionKey, window })} />

          <div className="hidden gap-2 md:flex">
            <ReserveButton slug={l.slug} window={window} />
            <Button variant="ghost" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved}>
              <Heart size={17} aria-hidden className={l.saved ? "fill-primary text-primary" : ""} /> {t(l.saved ? "detail.saved" : "detail.save")}
            </Button>
          </div>
          {save.isError && <Alert tone="error">{t("card.saveError")}</Alert>}
          <div className="flex flex-wrap items-start gap-3">
            <CompareButton id={l.id} />
            <CompareLink />
          </div>

          <Card className="space-y-1 text-sm">
            <h2 className="mb-1 font-semibold">{t("detail.owner")}</h2>
            <p>{l.ownerName} · {l.ownerType === "BUSINESS" ? t("detail.business") : t("detail.individual")}</p>
          </Card>
        </section>
      </div>

      {l.description && <p className="max-w-3xl whitespace-pre-line">{l.description}</p>}

      <div className="grid gap-4 md:grid-cols-3">
        {specs.length > 0 && (
          <Card>
            <h2 className="mb-2 font-semibold">{t("detail.specs")}</h2>
            <table className="w-full text-sm">
              <tbody>
                {specs.map(([k, v]) => (
                  <tr key={k} className="border-t border-line first:border-0">
                    <th scope="row" className="py-1.5 pe-2 text-start font-normal text-muted">{k}</th>
                    <td className="py-1.5">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
        {l.accessories.length > 0 && (
          <Card>
            <h2 className="mb-2 font-semibold">{t("detail.included")}</h2>
            <ul className="list-inside list-disc text-sm">{l.accessories.map((a) => <li key={a}>{a}</li>)}</ul>
          </Card>
        )}
        <Card className="space-y-1 text-sm">
          <h2 className="mb-2 font-semibold">{t("detail.policies")}</h2>
          <p>{t("detail.minDuration")}: {duration(l.minDurationMinutes, t)}</p>
          <p>{l.delivery ? <>{t("detail.deliveryFee")}: <span dir="ltr">{money(l.deliveryFee)}</span></> : t("detail.pickupOnly")}</p>
          <p>{t("detail.units")}: <span dir="ltr">{l.unitCount}</span></p>
        </Card>
      </div>

      {/* Sticky action bar on phones */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 flex gap-2 border-t border-line bg-surface p-3 md:hidden">
        <ReserveButton slug={l.slug} window={window} />
        <Button variant="ghost" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved} aria-label={t(l.saved ? "saved.remove" : "detail.save")}><Heart size={17} aria-hidden className={l.saved ? "fill-primary text-primary" : ""} /></Button>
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
      <Link href={checkoutHref({ listing: slug, ...(window ? winRange(window) : {}) })} aria-describedby={noteId}
        className="flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-4 font-medium text-primary-fg hover:bg-primary-hover">
        {t("detail.reserve")}
      </Link>
      <p id={noteId} className="mt-1 text-xs text-muted">{t("detail.reserveHint")}</p>
    </div>
  );
}

function CompareLink() {
  const { t } = useI18n();
  const c = useCompare();
  if (!c.ids.length) return null;
  return <Link href={`/compare?ids=${c.ids.join(",")}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">{fmt(t("compare.open"), { n: c.ids.length })}</Link>;
}
