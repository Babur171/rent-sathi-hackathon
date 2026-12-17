"use client";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListingDetail } from "@rentsathi/shared";
import { api, ApiRequestError } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { checkoutHref } from "@/lib/booking";
import { duration, mediaUrl, money, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Button, Card } from "@/components/ui";
import { AvailabilityCheck, CompareButton } from "@/components/availability";
import { useCompare } from "@/lib/compare";
import { fmt } from "@/lib/format";

export default function EquipmentPage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useI18n();
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const qc = useQueryClient();
  const [active, setActive] = useState(0);

  const q = useQuery({
    queryKey: ["listing", slug],
    queryFn: () => api<ListingDetail>(`/listings/${encodeURIComponent(slug)}`),
    retry: (n, e) => !(e instanceof ApiRequestError && e.status === 404) && n < 2,
  });

  const save = useMutation({
    mutationFn: (on: boolean) => api(`/me/favorites/${q.data!.id}`, { method: on ? "PUT" : "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["listing", slug] });
      qc.invalidateQueries({ queryKey: ["favorites"] });
    },
  });

  if (q.isPending) return <p className="text-muted">{t("common.loading")}</p>;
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
  const photos = l.photos.map((p) => mediaUrl(p)!);
  const toggleSave = () => {
    if (!me.data) return router.push(`/auth?next=${encodeURIComponent(path)}`);
    save.mutate(!l.saved);
  };
  const specs = Object.entries(l.specs);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <Link href="/search" className="inline-block min-h-11 py-2.5 text-sm text-primary underline">← {t("detail.back")}</Link>

      <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
        <section aria-label="Photos" className="space-y-2">
          <div className="aspect-[4/3] overflow-hidden rounded-lg border border-line bg-surface">
            {photos[active] && (
              // eslint-disable-next-line @next/next/no-img-element -- served by the API host
              <img src={photos[active]} alt={titleOf(l)} className="h-full w-full object-cover" />
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <button key={p} onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`} aria-pressed={i === active}
                  className={`size-16 shrink-0 overflow-hidden rounded border-2 ${i === active ? "border-primary" : "border-line"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div>
            {l.category && <p className="text-sm text-primary">{l.category.nameEn}</p>}
            <h1 className="text-2xl font-semibold">{titleOf(l)}</h1>
            <p className="text-muted">{l.area}, {l.city}</p>
            <p className="text-xs text-muted">{t("detail.location")}</p>
          </div>

          <Card className="space-y-1">
            {l.hourlyRate && <p className="text-lg"><strong dir="ltr">{money(l.hourlyRate)}</strong> {t("card.perHour")}</p>}
            {l.dailyRate && <p className="text-lg"><strong dir="ltr">{money(l.dailyRate)}</strong> {t("card.perDay")}</p>}
            <p>{t("card.deposit")}: <span dir="ltr">{money(l.deposit)}</span></p>
          </Card>

          <AvailabilityCheck slug={l.slug} />

          <div className="hidden gap-2 md:flex">
            <ReserveButton slug={l.slug} />
            <Button variant="ghost" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved}>
              {l.saved ? `♥ ${t("detail.saved")}` : `♡ ${t("detail.save")}`}
            </Button>
          </div>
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
      <div className="fixed inset-x-0 bottom-14 z-10 flex gap-2 border-t border-line bg-surface p-3 md:hidden">
        <ReserveButton slug={l.slug} />
        <Button variant="ghost" onClick={toggleSave} disabled={save.isPending} aria-pressed={l.saved}>{l.saved ? "♥" : "♡"}</Button>
      </div>
    </div>
  );
}

/** Opens checkout for this listing; the time can still be changed there. */
function ReserveButton({ slug }: { slug: string }) {
  const { t } = useI18n();
  return (
    <div className="flex-1">
      <Link href={checkoutHref({ listing: slug })} aria-describedby="reserve-note"
        className="flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 font-medium text-primary-fg hover:bg-primary-hover">
        {t("detail.reserve")}
      </Link>
      <p id="reserve-note" className="mt-1 text-xs text-muted">{t("detail.reserveHint")}</p>
    </div>
  );
}

function CompareLink() {
  const { t } = useI18n();
  const c = useCompare();
  if (!c.ids.length) return null;
  return <Link href={`/compare?ids=${c.ids.join(",")}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">{fmt(t("compare.open"), { n: c.ids.length })}</Link>;
}
