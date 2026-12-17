"use client";
import Link from "next/link";
import type { ListingCard as Card } from "@rentsathi/shared";
import { useI18n } from "./i18n-provider";
import { mediaUrl, money, titleOf } from "@/lib/format";

/**
 * Compact card: name, area, distance, rates, deposit on separate lines.
 * No availability or total is implied until the renter picks dates.
 */
export function ListingCard({ item }: { item: Card }) {
  const { t } = useI18n();
  const photo = mediaUrl(item.photo);
  return (
    <Link href={`/equipment/${item.slug}`} className="group block overflow-hidden rounded-lg border border-line bg-surface hover:border-primary">
      <div className="aspect-[4/3] bg-canvas">
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- served by the API host; sizes are already optimised server-side
          <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="space-y-1 p-3 text-sm">
        <h3 className="line-clamp-2 font-semibold text-ink group-hover:text-primary">{titleOf(item)}</h3>
        <p className="text-muted">
          {item.area}, {item.city}
          {item.distanceKm !== null && <> · <span dir="ltr">{item.distanceKm}</span> {t("card.away")}</>}
        </p>
        {item.hourlyRate && <p><span className="font-medium" dir="ltr">{money(item.hourlyRate)}</span> {t("card.perHour")}</p>}
        {item.dailyRate && <p><span className="font-medium" dir="ltr">{money(item.dailyRate)}</span> {t("card.perDay")}</p>}
        <p className="text-muted">{t("card.deposit")}: <span dir="ltr">{money(item.deposit)}</span></p>
        <p className="text-xs text-muted">{item.delivery ? `${t("card.pickup")} · ${t("card.delivery")}` : t("card.pickup")}</p>
      </div>
    </Link>
  );
}

export function CardSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="aspect-[4/3] animate-pulse bg-line/60" />
      <div className="space-y-2 p-3">
        <div className="h-4 w-3/4 animate-pulse rounded bg-line/60" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-line/60" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-line/60" />
      </div>
    </div>
  );
}
