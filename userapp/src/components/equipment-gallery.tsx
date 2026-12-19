"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { EquipmentImage } from "./equipment-image";
import { useI18n } from "./i18n-provider";
import { fmt } from "@/lib/format";

export function EquipmentGallery({ photos, title, badge }: { photos: string[]; title: string; badge?: string | null }) {
  const { t, locale } = useI18n();
  const [index, setIndex] = useState(0);
  const firstX = useRef<number | null>(null);
  const active = Math.min(index, Math.max(photos.length - 1, 0));
  const step = (direction: number) => setIndex((active + direction + photos.length) % photos.length);
  const arrowClass = "absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-ink shadow-card backdrop-blur transition hover:scale-105 hover:text-primary sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100";

  return (
    <section aria-label={t("search.photos")} className="min-w-0 space-y-3">
      <div className="group relative aspect-[4/3] touch-pan-y overflow-hidden rounded-[1.75rem] bg-accent shadow-card sm:aspect-[16/10]" onTouchStart={(event) => {
        firstX.current = event.touches[0]?.clientX ?? null;
      }} onTouchEnd={(event) => {
        if (photos.length < 2 || firstX.current === null) return;
        const shift = (event.changedTouches[0]?.clientX ?? firstX.current) - firstX.current;
        firstX.current = null;
        if (Math.abs(shift) > 40) step((shift < 0 ? 1 : -1) * (locale === "ur" ? -1 : 1));
      }}>
        <EquipmentImage src={photos[active] ?? null} alt={title} sizes="(min-width: 768px) 60vw, 96vw" eager className="transition-transform duration-700 group-hover:scale-[1.02]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/25 to-transparent" aria-hidden />
        {badge && <p className="absolute start-4 top-4 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-ink shadow-card backdrop-blur">{badge}</p>}
        {photos.length > 1 && <>
          <button type="button" onClick={() => step(-1)} aria-label={t("search.prevPhoto")} className={`${arrowClass} start-4`}><ChevronLeft size={20} className="rtl:-scale-x-100" aria-hidden /></button>
          <button type="button" onClick={() => step(1)} aria-label={t("search.nextPhoto")} className={`${arrowClass} end-4`}><ChevronRight size={20} className="rtl:-scale-x-100" aria-hidden /></button>
          <p className="absolute bottom-4 end-4 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur" aria-live="polite"><bdi>{active + 1} / {photos.length}</bdi></p>
        </>}
      </div>
      {photos.length > 1 && <div className="flex gap-2 overflow-x-auto p-1">
        {photos.map((photo, index) => (
          <button type="button" key={photo} onClick={() => setIndex(index)} aria-label={fmt(t("search.photo"), { n: index + 1 })} aria-pressed={index === active}
            className={`relative size-20 shrink-0 overflow-hidden rounded-2xl ring-2 ring-offset-2 ring-offset-canvas transition ${index === active ? "ring-primary" : "opacity-65 ring-transparent hover:opacity-100"}`}>
            <EquipmentImage src={photo} sizes="64px" />
          </button>
        ))}
      </div>}
    </section>
  );
}
