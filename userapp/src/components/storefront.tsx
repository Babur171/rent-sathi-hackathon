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
      <section aria-labelledby="home-title" className="rs-new-hero">
        <div className="rs-new-hero-copy">
          <p className="rs-new-eyebrow">{t("home.eyebrow")}</p>
          <h1 id="home-title">{t("home.lead")} <em>{t("home.accent")}</em></h1>
          <p className="rs-new-intro">{t("home.subtitle")}</p>
          <form role="search" className="rs-new-search" onSubmit={(event) => {
            event.preventDefault();
            const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
            const searchWindow = window ? Object.fromEntries(new URLSearchParams(winQuery(window))) : {};
            router.push(href({ q: query, ...searchWindow }));
          }}>
            <label className="rs-new-search-query">
              <Search size={20} aria-hidden />
              <span><strong>{t("home.what")}</strong><input name="q" dir="auto" maxLength={120} placeholder={t("home.example")} /></span>
            </label>
            <div className="rs-new-search-options">
              <SearchDates value={window} onChange={setWindow}>
                <SearchField icon={CalendarDays} label={t("home.date")} value={date || t("home.anyDate")} />
              </SearchDates>
              <Sheet title={t("home.where")} closeLabel={t("common.close")} open={locationOpen} onOpenChange={setLocationOpen}
                trigger={<SearchField icon={MapPin} label={t("home.where")} value={location} />}>
                <LocationPicker value={place} onChange={(value) => { choosePlace(value); setLocationOpen(false); }} />
              </Sheet>
            </div>
            <Button type="submit" className="rs-new-search-submit"><Search size={18} aria-hidden />{t("search.button")}</Button>
          </form>
        </div>
        <div className="rs-new-hero-photo">
          <Image priority fill src="/marketplace/camera.webp" alt="" sizes="(min-width: 1024px) 38vw, 100vw" className="object-cover" />
          <Link href={href({ category: "cameras" })}>{t("home.cameras")}<ArrowRight size={17} aria-hidden /></Link>
        </div>
      </section>
      <div className="rs-new-shortcuts">
        {([
          ["projectors", "projection", "home.projection"],
          ["power-tools", "tools", "home.tools"],
        ] as const).map(([slug, photo, label]) => <Link key={slug} href={href({ category: slug })}>
          <Image src={`/marketplace/${photo}.webp`} width={96} height={96} alt="" />
          <span>{t(label)}</span><ArrowRight size={17} aria-hidden />
        </Link>)}
        <Link href="/assistant" className="rs-new-shortcut-assistant"><Sparkles size={23} aria-hidden /><span>{t("home.assistantHeading")}</span><ArrowRight size={17} aria-hidden /></Link>
      </div>
      <div className="rs-new-market grid min-w-0 gap-8 border-t border-line pt-9 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,.3fr)]">
        <section className="min-w-0" aria-labelledby="nearby" aria-busy={nearby.isFetching}>
          <SectionHeading id="nearby" title={city ? fmt(t("home.inCity"), { city: cityLabel(city.nameEn, locale) }) : t(place.lat === undefined ? "home.featured" : "home.nearby")}
            href={searchLink} label={t("home.allEquipment")} extra={<CompareLink />} />
          {(nearby.isError || nearby.fetchStatus === "paused") && <Alert tone="error">{t(nearby.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => nearby.refetch()}>{t("common.retry")}</Button></Alert>}
          {listings.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {listings.map((item) => <ListingCard key={item.id} item={item} eager />)}
          </div>}
          {(nearby.isPending || nearby.isPlaceholderData) && nearby.fetchStatus !== "paused" && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          {nearby.isSuccess && !nearby.isPlaceholderData && listings.length === 0 && <div className="rs-catalog-empty"><p>{t("home.noPhotos")}</p><Link href={searchLink} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary">{t("home.allEquipment")} <ArrowRight size={17} aria-hidden /></Link></div>}
        </section>
        <section aria-labelledby="categories" className="min-w-0">
          <h2 id="categories" className="mb-3 text-lg font-semibold">{t("home.categories")}</h2>
          {(categories.isError || categories.fetchStatus === "paused") && <Alert tone="error">{t(categories.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => categories.refetch()}>{t("common.retry")}</Button></Alert>}
          {categories.isPending && categories.fetchStatus !== "paused" && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          <ul className="rs-new-categories grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {categories.data?.items.map((category) => {
              const Icon = categoryIcons[category.slug] ?? Grid2X2;
              return (
                <li key={category.slug} className="min-w-0">
                  <Link href={href({ category: category.slug })} className="flex min-h-12 items-center gap-3 border-b border-line px-1 text-sm font-medium transition-colors hover:text-primary">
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
