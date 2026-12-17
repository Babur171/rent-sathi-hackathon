"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  ArrowRight, AudioLines, CalendarDays, Camera, ChevronDown, Drill, Fan, Grid2X2, Lamp, MapPin, Monitor, Projector,
  Search, Sparkles, Tent, UtilityPole, Zap, type LucideIcon,
} from "lucide-react";
import { cityBySlug, type ListingDetail } from "@rentsathi/shared";
import { useI18n } from "@/components/i18n-provider";
import { LocationPicker } from "@/components/location-picker";
import { placeParams, usePlace } from "@/components/place-provider";
import { CardSkeleton, ListingCard } from "@/components/listing-card";
import { Alert, Button } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";
import { SearchDates } from "@/components/search-dates";
import { winQuery, type Win } from "@/components/window-picker";
import { EquipmentImage } from "@/components/equipment-image";
import { useCategories, useSearch } from "@/lib/catalog";
import { api } from "@/lib/api";
import { useRecentListings } from "@/lib/recent";
import { useCompare } from "@/lib/compare";
import { cityLabel, fmt, mediaUrl, money, titleOf } from "@/lib/format";

type Kit = { id: string; slug: string; titleEn: string; titleUr: string | null; discountBps: number; city: string; area: string; itemCount: number; fromPrice: number; photos: string[] };

const categoryIcons: Record<string, LucideIcon> = {
  projectors: Projector, sound: AudioLines, generators: Zap, cameras: Camera, "tents-furniture": Tent,
  "power-tools": Drill, ladders: UtilityPole, cooling: Fan, lighting: Lamp, screens: Monitor,
};
const categoryColors = ["#e4f3e9", "#e9eefb", "#f9ecda", "#ebe9fa", "#e5f1ef", "#f7eae3"];

export default function Home() {
  const { t, locale } = useI18n();
  const { place, choosePlace } = usePlace();
  const router = useRouter();
  const categories = useCategories();
  const [window, setWindow] = useState<Win | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);

  const city = place.city ? cityBySlug(place.city) : undefined;
  const location = city ? cityLabel(city.nameEn, locale) : t(place.lat === undefined ? "home.everywhere" : "search.nearMe");
  const localParams = placeParams(place);
  const nearby = useSearch(new URLSearchParams([...localParams, ["limit", "4"]]));
  const href = (extra?: Record<string, string>) => {
    const params = new URLSearchParams(localParams);
    if (extra) for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
    return `/search${params.size ? `?${params}` : ""}`;
  };
  const date = window && new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${window.date}T00:00:00Z`));
  const listings = nearby.data?.pages[0]?.items ?? [];
  const searchLink = href();

  return (
    <div className="space-y-7 sm:space-y-9">
      <section aria-labelledby="home-title" className="relative isolate">
        <div className="relative isolate min-h-[390px] overflow-hidden rounded-[24px] bg-[#092c26] text-white sm:min-h-[338px] lg:min-h-[364px]">
          <Image priority fill src="/marketplace/hero.webp" alt="" sizes="(min-width: 1344px) 1280px, 100vw" className="hero-image object-cover" />
          <div className="hero-shade absolute inset-0" />
          <div className="relative max-w-[48rem] px-6 pb-36 pt-8 sm:px-11 sm:pb-17 sm:pt-11 lg:px-14 lg:pt-12">
            <p className="mb-3 text-[10px] font-semibold tracking-[0.16em] text-[#bce7ce] sm:text-xs">{t("home.eyebrow")}</p>
            <h1 id="home-title" className="text-[clamp(2.5rem,5.5vw,4.6rem)] font-semibold leading-[1.05] tracking-[-0.066em] rtl:leading-[1.34]">
              {t("home.lead")}<br /><span className="text-[#baf0cb]">{t("home.accent")}</span>
            </h1>
            <p className="mt-4 max-w-[30rem] text-sm leading-relaxed text-[#e0eee7] sm:text-base">{t("home.subtitle")}</p>
          </div>
        </div>

        <form role="search" className="relative mx-3 -mt-16 grid min-w-0 gap-1 rounded-2xl border border-line bg-surface p-2.5 shadow-[0_12px_30px_#143b2820] sm:mx-8 sm:-mt-10 sm:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:mx-12"
          onSubmit={(event) => {
            event.preventDefault();
            const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
            const searchWindow = window ? Object.fromEntries(new URLSearchParams(winQuery(window))) : {};
            router.push(href({ q: query, ...searchWindow }));
          }}>
          <label className="flex min-h-14 min-w-0 items-center gap-3 px-3">
            <Search className="shrink-0 text-primary" size={19} aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs font-semibold">{t("home.what")}</span>
              <input name="q" dir="auto" maxLength={120} placeholder={t("home.example")} className="min-h-8 w-full min-w-0 rounded-sm bg-transparent text-start text-sm text-ink placeholder:text-muted" />
            </span>
          </label>
          <div className="min-w-0 border-t border-line sm:border-s sm:border-t-0">
            <SearchDates value={window} onChange={setWindow}>
              <SearchField icon={CalendarDays} label={t("home.date")} value={date || t("home.anyDate")} />
            </SearchDates>
          </div>
          <div className="min-w-0 border-t border-line sm:border-s sm:border-t-0">
            <Sheet title={t("home.where")} closeLabel={t("common.close")} open={locationOpen} onOpenChange={setLocationOpen}
              trigger={<SearchField icon={MapPin} label={t("home.where")} value={location} />}>
              <LocationPicker value={place} onChange={(value) => { choosePlace(value); setLocationOpen(false); }} />
            </Sheet>
          </div>
          <Button type="submit" className="min-h-12 self-stretch px-5 sm:self-center lg:px-6">
            <Search size={17} aria-hidden />{t("search.button")}
          </Button>
        </form>
      </section>

      <section aria-labelledby="categories">
        <SectionHeading id="categories" title={t("home.categories")} href={searchLink} label={t("search.allCategories")} />
        {(categories.isError || categories.fetchStatus === "paused") && <Alert tone="error">{t(categories.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => categories.refetch()}>{t("common.retry")}</Button></Alert>}
        <ul className="grid grid-flow-col auto-cols-[116px] gap-2.5 overflow-x-auto px-1 pb-2 pt-1 [scrollbar-width:thin] xl:grid-flow-row xl:grid-cols-10">
          {categories.isPending && categories.fetchStatus !== "paused" && Array.from({ length: 10 }, (_, n) => <li key={n} aria-hidden className="h-[98px] rounded-2xl bg-line/65 motion-safe:animate-pulse" />)}
          {categories.data?.items.map((category, index) => {
            const Icon = categoryIcons[category.slug] ?? Grid2X2;
            return (
              <li key={category.slug} className="min-w-0">
                <Link href={href({ category: category.slug })} className="flex min-h-[98px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-2 py-2.5 text-center text-[11px] font-semibold leading-tight motion-safe:transition-colors hover:border-primary/45 hover:text-primary">
                  <span style={{ backgroundColor: categoryColors[index % categoryColors.length] }} className="grid size-10 place-items-center rounded-xl text-primary"><Icon size={20} strokeWidth={1.75} aria-hidden /></span>
                  {locale === "ur" ? category.nameUr : category.nameEn}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#d3e8dd] bg-[#e9f4ee] p-3.5 sm:px-5">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-white"><Sparkles size={21} aria-hidden /></div>
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="font-semibold">{t("home.assistantHeading")}</h2>
          <p className="text-sm text-muted">{t("home.helper")}</p>
        </div>
        <Button asChild variant="ghost" className="border-[#cde2d6] text-primary"><Link href="/assistant">{t("home.help")} <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden /></Link></Button>
      </aside>

      <section aria-labelledby="nearby" aria-busy={nearby.isFetching}>
        <SectionHeading id="nearby" title={city ? fmt(t("home.inCity"), { city: cityLabel(city.nameEn, locale) }) : t(place.lat === undefined ? "home.featured" : "home.nearby")}
          href={searchLink} label={t("home.allEquipment")} extra={<CompareLink />} />
        {(nearby.isError || nearby.fetchStatus === "paused") && <Alert tone="error">{t(nearby.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => nearby.refetch()}>{t("common.retry")}</Button></Alert>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {nearby.isPending && nearby.fetchStatus !== "paused" && Array.from({ length: 4 }, (_, index) => <CardSkeleton key={index} />)}
          {listings.map((item, index) => <ListingCard key={item.id} item={item} eager={index < 2} />)}
        </div>
        {nearby.isSuccess && listings.length === 0 && <p className="rounded-2xl border border-line bg-surface p-5 text-muted">{t("search.empty")}</p>}
      </section>

      <Kits city={place.city} />
      <RecentlyViewed />
    </div>
  );
}

function SearchField({ icon: Icon, label, value, ...props }: { icon: LucideIcon; label: string; value: string } & React.ComponentProps<"button">) {
  return (
    <button {...props} type="button" className="flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-xl px-3 text-start hover:bg-canvas">
      <Icon size={18} className="shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold">{label}</span>
        <span className="block truncate text-sm text-muted">{value}</span>
      </span>
      <ChevronDown size={14} className="shrink-0 text-muted" aria-hidden />
    </button>
  );
}

function SectionHeading({ id, title, href, label, extra }: { id: string; title: string; href?: string; label?: string; extra?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
      <h2 id={id} className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {extra}
        {href && <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline">
          {label}<ArrowRight size={17} className="rtl:-scale-x-100" aria-hidden />
        </Link>}
      </div>
    </div>
  );
}

function CompareLink() {
  const { t } = useI18n();
  const compare = useCompare();
  if (!compare.ids.length) return null;
  return <Link href={`/compare?ids=${compare.ids.join(",")}`} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-medium text-primary">{fmt(t("compare.open"), { n: compare.ids.length })}</Link>;
}

function Kits({ city }: { city?: string }) {
  const { t, locale } = useI18n();
  const kits = useQuery({
    queryKey: ["kits", city ?? ""],
    queryFn: ({ signal }) => api<{ items: Kit[] }>(`/packages?limit=6${city ? `&city=${city}` : ""}`, { signal }),
  });

  if (kits.isSuccess && !kits.data.items.length) return null;
  return (
    <section aria-labelledby="kits" aria-busy={kits.isFetching}>
      <SectionHeading id="kits" title={t("pkg.kits")} />
      <p className="mb-4 text-sm text-muted">{t("home.kitsIntro")}</p>
      {(kits.isError || kits.fetchStatus === "paused") && <Alert tone="error">{t(kits.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => kits.refetch()}>{t("common.retry")}</Button></Alert>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kits.isPending && kits.fetchStatus !== "paused" && Array.from({ length: 3 }, (_, index) => <li key={index}><CardSkeleton /></li>)}
        {kits.data?.items.map((kit) => (
          <li key={kit.id}>
            <Link href={`/packages/${kit.slug}`} className="block overflow-hidden rounded-2xl border border-line bg-surface hover:border-primary">
              <div className="flex h-28 bg-canvas">
                {(kit.photos.length ? kit.photos.slice(0, 3) : [null]).map((photo, index) => <div key={`${photo}-${index}`} className="relative min-w-0 flex-1">
                  <EquipmentImage src={mediaUrl(photo)} sizes="25vw" />
                </div>)}
              </div>
              <div className="space-y-1 p-4 text-sm">
                <h3 dir="auto" className="text-start font-semibold">{titleOf(kit, locale)}</h3>
                <p className="text-muted"><bdi>{kit.area}</bdi> · {cityLabel(kit.city, locale)} · {fmt(t("pkg.items"), { n: kit.itemCount })}</p>
                <p className="font-semibold">{fmt(t("pkg.fromDay"), { price: money(kit.fromPrice) })}</p>
                {kit.discountBps > 0 && <p className="text-xs font-medium text-primary">{fmt(t("pkg.off"), { p: kit.discountBps / 100 })}</p>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}


function RecentlyViewed() {
  const { t } = useI18n();
  const slugs = useRecentListings();
  const results = useQueries({
    queries: slugs.map((slug) => ({
      queryKey: ["listing", slug],
      queryFn: ({ signal }: { signal: AbortSignal }) => api<ListingDetail>(`/listings/${encodeURIComponent(slug)}`, { signal }),
      retry: false,
    })),
  });
  const available = results.flatMap(({ data }) => data ? [data] : []);
  if (!available.length) return null;

  return (
    <section aria-labelledby="recent">
      <SectionHeading id="recent" title={t("home.recent")} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {available.map((item) => <ListingCard key={item.id} item={item} />)}
      </div>
    </section>
  );
}
