"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { CompareItem } from "@rentsathi/shared";
import { api } from "@/lib/api";
import { mediaUrl, money, span, titleOf } from "@/lib/format";
import { useCompare } from "@/lib/compare";
import { useI18n } from "@/components/i18n-provider";
import { methodKey } from "@/components/availability";
import { Alert, Button, Card } from "@/components/ui";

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
    <div className="space-y-4">
      <h1 className="rs-title text-2xl font-semibold">{t("compare.title")}</h1>
      {!ids.length && (
        <Card className="space-y-3">
          <p>{t("compare.empty")}</p>
          <Link href="/search" className="text-primary underline">{t("saved.browse")}</Link>
        </Card>
      )}
      {ids.length > 0 && (
        <label className="flex items-center gap-2 text-sm">
          {t("compare.for")}
          <select className="min-h-11 rounded-md border border-line bg-surface px-2" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {HOURS.map((h) => <option key={h} value={h}>{span(h * 60, t)}</option>)}
          </select>
        </label>
      )}
      {q.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>}
      {q.isPending && ids.length > 0 && <p className="text-muted">{t("common.loading")}</p>}
      {q.data && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] table-fixed border-collapse text-sm">
            <caption className="sr-only">{t("compare.title")}</caption>
            <thead>
              <tr>
                <th scope="col" className="w-32 p-2 text-start text-muted">{t("compare.item")}</th>
                {q.data.items.map((it) => (
                  <th key={it.id} scope="col" className="p-2 text-start align-top font-normal">
                    <div className="mb-2 aspect-[4/3] overflow-hidden rounded bg-canvas">
                      {/* eslint-disable-next-line @next/next/no-img-element -- served by the API host */}
                      {it.photo && <img src={mediaUrl(it.photo, it.slug)!} alt="" className="h-full w-full object-cover" />}
                    </div>
                    {it.available
                      ? <Link href={`/equipment/${it.slug}`} className="font-semibold hover:text-primary">{titleOf(it, locale)}</Link>
                      : <span className="font-semibold text-muted line-through">{titleOf(it, locale)}</span>}
                    {!it.available && <p className="mt-1 rounded bg-pending-bg px-2 py-0.5 text-xs text-pending">{t("compare.gone")}</p>}
                    <p className="text-muted">{it.area}, {it.city}</p>
                    <button onClick={() => remove(it.id)} className="mt-1 min-h-11 text-xs text-danger underline">{t("compare.remove")}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Line label={t("price.rent")} items={q.data.items} cell={(it) => it.rent === null ? "—" : <><span dir="ltr">{money(it.rent)}</span><br /><span className="text-xs text-muted">{t(methodKey(it.method!))}</span></>} />
              <Line label={t("price.deposit")} items={q.data.items} cell={(it) => <span dir="ltr">{money(it.deposit)}</span>} />
              <Line label={t("compare.total")} strong items={q.data.items} cell={(it) => it.total === null ? "—" : <span dir="ltr">{money(it.total)}</span>} />
              <Line label={t("card.delivery")} items={q.data.items} cell={(it) => it.deliveryFee === null ? t("detail.pickupOnly") : <span dir="ltr">+ {money(it.deliveryFee)}</span>} />
              <Line label={t("compare.distance")} items={q.data.items} cell={(it) => it.distanceKm === null ? "—" : <span dir="ltr">{it.distanceKm} km</span>} />
              <Line label={t("compare.units")} items={q.data.items} cell={(it) => <span dir="ltr">{it.readyUnits}</span>} />
              <Line label={t("compare.inclusions")} items={q.data.items} cell={(it) => it.inclusions.length ? <ul className="list-inside list-disc">{it.inclusions.map((x) => <li key={x}>{x}</li>)}</ul> : "—"} />
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{t("price.note")}</p>
        </div>
      )}
    </div>
  );
}

function Line({ label, items, cell, strong }: { label: string; items: CompareItem[]; cell: (it: CompareItem) => React.ReactNode; strong?: boolean }) {
  return (
    <tr className="border-t border-line">
      <th scope="row" className="p-2 text-start align-top font-normal text-muted">{label}</th>
      {items.map((it) => <td key={it.id} className={`p-2 align-top ${strong ? "font-semibold" : ""}`}>{cell(it)}</td>)}
    </tr>
  );
}
