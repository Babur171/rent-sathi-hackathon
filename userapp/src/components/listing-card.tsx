"use client";

import Link from "next/link";
import { Heart, MapPin, Star } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ListingCard as Listing } from "@rentsathi/shared";
import { useI18n } from "./i18n-provider";
import { cityLabel, fmt, mediaUrl, money, titleOf } from "@/lib/format";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { favoritesKey, useFavorites } from "@/lib/favorites";
import { EquipmentImage } from "./equipment-image";

export function ListingCard({ item, window, eager }: { item: Listing; window?: string; eager?: boolean }) {
  const { t, locale } = useI18n();
  const name = titleOf(item, locale);
  const href = `/equipment/${item.slug}${window ? `?${window}` : ""}`;
  const rate = item.dailyRate ?? item.hourlyRate;
  return (
    <article className="group relative h-full min-w-0 rounded-3xl border border-line bg-surface p-1.5 shadow-sm motion-safe:transition-[transform,box-shadow] motion-safe:duration-150 [@media(hover:hover)]:hover:shadow-md motion-safe:[@media(hover:hover)]:hover:-translate-y-0.5">
      <Link href={href} className="block h-full overflow-hidden rounded-2xl">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[1.15rem] bg-accent">
          <EquipmentImage src={mediaUrl(item.photo, item.slug)} sizes="(min-width: 1024px) 24vw, (min-width: 640px) 45vw, 92vw" eager={eager}
            className="motion-safe:transition-transform motion-safe:duration-150 motion-safe:[@media(hover:hover)]:group-hover:scale-[1.025]" />
          {window && <span className="absolute bottom-3 start-3 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary">{t("card.available")}</span>}
        </div>
        <div className="space-y-2 p-3.5 sm:p-4">
          <div className="flex items-start gap-2">
            <h3 dir="auto" className="line-clamp-2 min-w-0 flex-1 text-start text-lg font-semibold tracking-tight leading-snug group-hover:text-primary">{name}</h3>
            {item.rating && <span className="flex shrink-0 items-center gap-1 text-xs text-muted"><Star size={13} aria-hidden /><bdi>{item.rating.average} ({item.rating.count})</bdi></span>}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <MapPin size={14} className="shrink-0" aria-hidden />
            <bdi>{item.area}</bdi><span aria-hidden>·</span><span>{cityLabel(item.city, locale)}</span>
            {item.distanceKm !== null && <span>· <bdi>{item.distanceKm}</bdi> {t("card.away")}</span>}
          </p>
          <div className="border-t border-line pt-2 text-sm">
            {rate !== null && <p><strong className="text-base"><bdi>{money(rate)}</bdi></strong> <span className="text-muted">{t(item.dailyRate !== null ? "card.perDay" : "card.perHour")}</span></p>}
            <p className="mt-0.5 text-xs text-muted">{t("card.deposit")} <span aria-hidden>·</span> <bdi>{money(item.deposit)}</bdi></p>
          </div>
        </div>
      </Link>
      <FavoriteAction item={item} name={name} href={href} />
    </article>
  );
}

function FavoriteAction({ item, name, href }: { item: Listing; name: string; href: string }) {
  const { t } = useI18n();
  const me = useMe();
  const favorites = useFavorites(!!me.data);
  const queryClient = useQueryClient();
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [animate, setAnimate] = useState(false);
  const saved = optimistic ?? favorites.data?.items.some((favorite) => favorite.listingId === item.id) ?? false;

  const save = useMutation({
    mutationFn: (next: boolean) => api(`/me/favorites/${item.id}`, { method: next ? "PUT" : "DELETE" }),
    onMutate: (next) => { setOptimistic(next); setAnimate(true); },
    onSuccess: (_, next) => {
      queryClient.setQueryData(favoritesKey, (data: ReturnType<typeof useFavorites>["data"]) => {
        if (!data) return data;
        const items = data.items.filter((favorite) => favorite.listingId !== item.id);
        return { items: next ? [{ ...item, listingId: item.id, available: true }, ...items] : items };
      });
      queryClient.setQueryData(["listing", item.slug], (listing: (Listing & { saved?: boolean }) | undefined) =>
        listing && { ...listing, saved: next });
    },
    onSettled: () => {
      setOptimistic(null);
      void queryClient.invalidateQueries({ queryKey: favoritesKey });
      void queryClient.invalidateQueries({ queryKey: ["listing", item.slug] });
    },
  });

  useEffect(() => {
    if (!animate) return;
    const timer = setTimeout(() => setAnimate(false), 150);
    return () => clearTimeout(timer);
  }, [animate]);

  const label = fmt(t(saved ? "card.removeNamed" : "card.saveNamed"), { item: name });
  const style = "absolute end-3 top-3 grid size-11 place-items-center rounded-full border border-line bg-surface/95 text-ink shadow-sm hover:text-primary focus-visible:outline-primary";
  if (!me.data) {
    return <Link href={`/auth?next=${encodeURIComponent(href)}`} aria-label={label} className={style}><Heart size={18} aria-hidden /></Link>;
  }

  return (
    <>
      <button type="button" className={style} aria-label={label} aria-pressed={saved} disabled={save.isPending || favorites.isPending}
        onClick={() => save.mutate(!saved)}>
        <Heart size={18} aria-hidden className={`${saved ? "fill-primary text-primary" : ""} ${animate ? "motion-safe:animate-[heart-tap_140ms_ease-out]" : ""}`} />
      </button>
      {save.isError && <p role="alert" className="absolute inset-x-3 top-16 rounded-lg border border-danger/30 bg-danger-bg p-2 text-xs font-medium text-danger">{t("card.saveError")}</p>}
    </>
  );
}

export function CardSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="aspect-[4/3] motion-safe:animate-pulse bg-line/70" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-3/4 rounded bg-line/70" />
        <div className="h-3 w-1/2 rounded bg-line/70" />
        <div className="h-8 w-2/3 rounded bg-line/70" />
      </div>
    </div>
  );
}
