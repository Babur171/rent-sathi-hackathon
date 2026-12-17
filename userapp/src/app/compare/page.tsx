"use client";
import Link from "next/link";
import { Scale } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { CompareItem } from "@rentsathi/shared";
import { api } from "@/lib/api";
import { mediaUrl, money, span, titleOf } from "@/lib/format";
import { useCompare } from "@/lib/compare";
import { useI18n } from "@/components/i18n-provider";
import { methodKey } from "@/components/availability";
import { EmptyState, PageHead } from "@/components/page-head";
import { Alert, Button } from "@/components/ui";

const HOURS = [4, 8, 24, 48, 72, 168];

export default function ComparePage() {
  return <Suspense><Compare /></Suspense>;
}

function Compare() {
  const { t, locale } = useI18n();
  const sp = useSearchParams();
  const router = useRouter();
  const tray = useCompare();
  const [hours, setHours] = useState(24);
  // The URL wins (shareable); otherwise use this browser's compare tray.
  const urlIds = (sp.get("ids") ?? "").split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 3);
  const ids = urlIds.length ? urlIds : tray.ids;
  useEffect(() => {
    if (!urlIds.length && tray.ids.length) router.replace(`/compare?ids=${tray.ids.join(",")}`);
  }, [urlIds.length, tray.ids, router]);

  const q = useQuery({
    queryKey: ["compare", ids.join(","), hours],
    enabled: ids.length > 0,
    queryFn: () => api<{ items: CompareItem[] }>(`/compare?ids=${ids.join(",")}&hours=${hours}`),
  });

  const remove = (id: string) => {
    tray.remove(id);
    const left = ids.filter((x) => x !== id);
    router.replace(left.length ? `/compare?ids=${left.join(",")}` : "/compare");
  };

  return (
    <div className="space-y-5">
      <PageHead icon={Scale} title={t("compare.title")}>
      {ids.length > 0 && (
        <label className="flex items-center gap-2 text-sm">
          {t("compare.for")}
          <select className="min-h-11 rounded-md border border-line bg-surface px-2" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {HOURS.map((h) => <option key={h} value={h}>{span(h * 60, t)}</option>)}
          </select>
        </label>
      )}
      </PageHead>
      {!ids.length && <EmptyState icon={Scale} text={t("compare.empty")} href="/search" action={t("saved.browse")} />}
      {q.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>}
      {q.isPending && ids.length > 0 && <p className="text-muted">{t("common.loading")}</p>}
      {q.data && <>
        <div className="rs-compare-grid">
          {q.data.items.map((it) => (
            <article key={it.id} className="rs-compare-card">
              <div className="rs-compare-photo">
                {/* eslint-disable-next-line @next/next/no-img-element -- served by the API host */}
                {it.photo && <img src={mediaUrl(it.photo, it.slug)!} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="rs-compare-content">
                <div className="rs-compare-title"><div>
                  {it.available ? <Link href={`/equipment/${it.slug}`} className="hover:text-primary">{titleOf(it, locale)}</Link> : <span className="text-muted line-through">{titleOf(it, locale)}</span>}
                  <p className="text-sm text-muted">{it.area}, {it.city}</p>
                </div><button onClick={() => remove(it.id)} className="min-h-11 text-xs text-danger underline">{t("compare.remove")}</button></div>
                {!it.available && <p className="rounded bg-pending-bg px-2 py-1 text-xs text-pending">{t("compare.gone")}</p>}
                <div className="rs-compare-price"><span>{t("compare.total")}</span><strong dir="ltr">{it.total === null ? "—" : money(it.total)}</strong></div>
                <dl className="rs-compare-facts">
                  <Fact label={t("price.rent")} value={it.rent === null ? "—" : <><span dir="ltr">{money(it.rent)}</span> · {t(methodKey(it.method!))}</>} />
                  <Fact label={t("price.deposit")} value={<span dir="ltr">{money(it.deposit)}</span>} />
                  <Fact label={t("card.delivery")} value={it.deliveryFee === null ? t("detail.pickupOnly") : <span dir="ltr">+ {money(it.deliveryFee)}</span>} />
                  <Fact label={t("compare.distance")} value={it.distanceKm === null ? "—" : <span dir="ltr">{it.distanceKm} km</span>} />
                  <Fact label={t("compare.units")} value={<span dir="ltr">{it.readyUnits}</span>} />
                  <Fact label={t("compare.inclusions")} value={it.inclusions.length ? it.inclusions.join(", ") : "—"} />
                </dl>
                {it.available && <Link href={`/equipment/${it.slug}`} className="rs-compare-action">{t("compare.view")} →</Link>}
              </div>
            </article>
          ))}
        </div>
        <p className="text-xs text-muted">{t("price.note")}</p>
      </>}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
