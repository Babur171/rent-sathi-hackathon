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
import { useCategories, useSearch, type Category, type SearchPage } from "@/lib/catalog";
import { api, catalogSignal } from "@/lib/api";
import { useRecentListings } from "@/lib/recent";
import { useCompare } from "@/lib/compare";
import { cityLabel, fmt, money, titleOf } from "@/lib/format";

export type Kit = { id: string; slug: string; titleEn: string; titleUr: string | null; discountBps: number; city: string; area: string; itemCount: number; fromPrice: number; photos: string[] };

const categoryIcons: Record<string, LucideIcon> = {
  projectors: Projector, sound: AudioLines, generators: Zap, cameras: Camera, "tents-furniture": Tent,
  "power-tools": Drill, ladders: UtilityPole, cooling: Fan, lighting: Lamp, screens: Monitor,
};
type StorefrontProps = {
  categoriesSeed?: { items: Category[] };
  listingsSeed?: SearchPage;
  kitsSeed?: { items: Kit[] };
};

export default function Storefront({ categoriesSeed, listingsSeed, kitsSeed }: StorefrontProps) {
  const { t, locale } = useI18n();
  const { place, choosePlace } = usePlace();
  const router = useRouter();
  const categories = useCategories(categoriesSeed);
  const [window, setWindow] = useState<Win | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);

  const city = place.city ? cityBySlug(place.city) : undefined;
  const location = city ? cityLabel(city.nameEn, locale) : t(place.lat === undefined ? "home.everywhere" : "search.nearMe");
  const localParams = placeParams(place);
  const nearby = useSearch(new URLSearchParams([...localParams, ["limit", "6"]]), true, localParams.size ? undefined : listingsSeed);
  const href = (extra?: Record<string, string>) => {
    const params = new URLSearchParams(localParams);
    if (extra) for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
    return `/search${params.size ? `?${params}` : ""}`;
  };
  const date = window && new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${window.date}T00:00:00Z`));
  const listings = nearby.isPlaceholderData ? [] : nearby.data?.pages[0]?.items ?? [];
  const searchLink = href();

  return (
    <div className="space-y-10 sm:space-y-14">
      <section aria-labelledby="home-title" className="rs-discovery grid min-w-0 gap-3 lg:grid-cols-[1.05fr_1fr]">
        <div className="rs-discovery-intro flex min-w-0 flex-col justify-center">
          <p className="rs-kicker mb-4 flex items-center gap-3 text-xs font-semibold tracking-[.12em] text-primary"><span aria-hidden className="h-px w-8 bg-primary" />{t("home.eyebrow")}</p>
          <h1 id="home-title" className="text-[clamp(2.75rem,5.2vw,4.75rem)] font-semibold leading-[1.03] tracking-[-.065em] rtl:leading-[1.32] rtl:tracking-normal">
            {t("home.lead")}<br /><span className="rs-display-accent">{t("home.accent")}</span>
          </h1>
          <p className="my-5 max-w-md leading-relaxed text-white/85">{t("home.subtitle")}</p>
          <form role="search" className="grid min-w-0 grid-cols-2 gap-px text-ink overflow-hidden rounded-2xl border border-line bg-line shadow-sm"
            onSubmit={(event) => {
              event.preventDefault();
              const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
              const searchWindow = window ? Object.fromEntries(new URLSearchParams(winQuery(window))) : {};
              router.push(href({ q: query, ...searchWindow }));
            }}>
            <label className="col-span-2 flex min-h-16 min-w-0 items-center gap-3 bg-surface px-4">
              <Search className="shrink-0 text-primary" size={19} aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-xs font-semibold">{t("home.what")}</span>
                <input name="q" dir="auto" maxLength={120} placeholder={t("home.example")} className="min-h-8 w-full min-w-0 rounded-sm bg-transparent text-start text-sm text-ink placeholder:text-muted" />
              </span>
            </label>
            <div className="min-w-0 bg-surface">
              <SearchDates value={window} onChange={setWindow}>
                <SearchField icon={CalendarDays} label={t("home.date")} value={date || t("home.anyDate")} />
              </SearchDates>
            </div>
            <div className="min-w-0 bg-surface">
              <Sheet title={t("home.where")} closeLabel={t("common.close")} open={locationOpen} onOpenChange={setLocationOpen}
                trigger={<SearchField icon={MapPin} label={t("home.where")} value={location} />}>
                <LocationPicker value={place} onChange={(value) => { choosePlace(value); setLocationOpen(false); }} />
              </Sheet>
            </div>
            <Button type="submit" className="col-span-2 min-h-12 rounded-none">
              <Search size={17} aria-hidden />{t("search.button")}
            </Button>
          </form>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <div className="grid h-44 min-w-0 grid-cols-[1.7fr_1fr] grid-rows-2 gap-2 sm:h-64 lg:h-auto lg:min-h-72 lg:flex-1">
            {([
              ["cameras", "camera", "home.cameras"],
              ["power-tools", "tools", "home.tools"],
              ["projectors", "projection", "home.projection"],
            ] as const).map(([slug, photo, label], index) => (
              <Link key={slug} href={href({ category: slug })} className={`group relative isolate overflow-hidden rounded-2xl bg-accent ${index === 0 ? "row-span-2" : ""}`}>
                <Image priority={index === 0} fill sizes={index === 0 ? "(min-width: 1024px) 32vw, 62vw" : "(min-width: 1024px) 16vw, 36vw"} src={`/marketplace/${photo}.webp`} alt="" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 to-transparent px-3 pb-2 pt-6 text-sm font-medium text-white sm:px-4 sm:pb-3">{t(label)}<ArrowRight size={16} aria-hidden className="rtl:-scale-x-100" /></span>
              </Link>
            ))}
          </div>
          <Link href="/assistant" className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-canvas">
            <Sparkles size={20} aria-hidden className="min-w-0" /><span className="flex-1 text-sm font-semibold">{t("home.assistantHeading")}</span><ArrowRight aria-hidden size={18} className="rtl:-scale-x-100" />
          </Link>
        </div>
      </section>
      <div className="grid min-w-0 gap-6 border-t border-line pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,.34fr)] lg:gap-10">
        <section className="min-w-0" aria-labelledby="nearby" aria-busy={nearby.isFetching}>
          <SectionHeading id="nearby" title={city ? fmt(t("home.inCity"), { city: cityLabel(city.nameEn, locale) }) : t(place.lat === undefined ? "home.featured" : "home.nearby")}
            href={searchLink} label={t("home.allEquipment")} extra={<CompareLink />} />
          {(nearby.isError || nearby.fetchStatus === "paused") && <Alert tone="error">{t(nearby.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => nearby.refetch()}>{t("common.retry")}</Button></Alert>}
          {listings.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {listings.map((item, index) => <ListingCard key={item.id} item={item} eager={index < 2} />)}
          </div>}
          {(nearby.isPending || nearby.isPlaceholderData) && nearby.fetchStatus !== "paused" && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          {nearby.isSuccess && !nearby.isPlaceholderData && listings.length === 0 && <div className="rs-catalog-empty"><p>{t("home.noPhotos")}</p><Link href={searchLink} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary">{t("home.allEquipment")} <ArrowRight size={17} aria-hidden /></Link></div>}
        </section>
        <section aria-labelledby="categories" className="min-w-0">
          <h2 id="categories" className="mb-3 text-lg font-semibold">{t("home.categories")}</h2>
          {(categories.isError || categories.fetchStatus === "paused") && <Alert tone="error">{t(categories.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => categories.refetch()}>{t("common.retry")}</Button></Alert>}
          {categories.isPending && categories.fetchStatus !== "paused" && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {categories.data?.items.map((category) => {
              const Icon = categoryIcons[category.slug] ?? Grid2X2;
              return (
                <li key={category.slug} className="shrink-0">
                  <Link href={href({ category: category.slug })} className="flex min-h-16 items-center gap-2 rounded-2xl border border-line bg-surface px-3 text-sm font-medium shadow-sm transition-colors hover:border-primary hover:bg-accent">
                    <Icon size={17} className="shrink-0 text-primary" aria-hidden />
                    {locale === "ur" ? category.nameUr : category.nameEn}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

      </div>
      <Kits city={place.city} initialData={place.city ? undefined : kitsSeed} />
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

function Kits({ city, initialData }: { city?: string; initialData?: { items: Kit[] } }) {
  const { t, locale } = useI18n();
  const kits = useQuery({
    retry: false,
    initialData,
    queryKey: ["kits", city ?? ""],
    queryFn: ({ signal }) => api<{ items: Kit[] }>(`/packages?limit=6${city ? `&city=${city}` : ""}`, { signal: catalogSignal(signal) }),
  });

  if (kits.isSuccess && !kits.data.items.length) return null;
  return (
    <section aria-labelledby="kits" aria-busy={kits.isFetching}>
      <SectionHeading id="kits" title={t("pkg.kits")} />
      <p className="mb-4 text-sm text-muted">{t("home.kitsIntro")}</p>
      {(kits.isError || kits.fetchStatus === "paused") && <Alert tone="error">{t(kits.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => kits.refetch()}>{t("common.retry")}</Button></Alert>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kits.isPending && kits.fetchStatus !== "paused" && Array.from({ length: 3 }, (_, index) => <li key={index}><CardSkeleton /></li>)}
        {kits.data?.items.map((kit, index) => (
          <li key={kit.id}>
            <Link href={`/packages/${kit.slug}`} className="block h-full overflow-hidden rounded-3xl border border-line bg-surface transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-lg">
              <div className="rs-kit-art" aria-hidden><span>{String(index + 1).padStart(2, "0")}</span><Grid2X2 size={42} strokeWidth={1} /></div>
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
  const available = results.flatMap(({ data }) => data?.photo ? [data] : []);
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
