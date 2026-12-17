"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Search, SearchX, SlidersHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { CITIES } from "@rentsathi/shared";
import { useI18n } from "@/components/i18n-provider";
import { LocationPicker, type Place } from "@/components/location-picker";
import { CardSkeleton, ListingCard } from "@/components/listing-card";
import { PageHead } from "@/components/page-head";
import { Alert, Button, inputStyles } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";
import { SearchDates, selectedWindow } from "@/components/search-dates";
import { ResultReveal } from "@/components/result-reveal";
import { winQuery } from "@/components/window-picker";
import { apiParams, useCategories, useSearch } from "@/lib/catalog";
import { fmt, pkDateTime } from "@/lib/format";

export default function SearchPage() {
  return <Suspense fallback={<div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>}><SearchInner /></Suspense>;
}

const toRupees = (paisa: string | null) => (paisa === null ? "" : String(Number(paisa) / 100));
const toPaisa = (rupees: FormDataEntryValue | null) => (rupees !== null && rupees !== "" ? String(Math.round(Number(rupees) * 100)) : undefined);

function SearchInner() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const categories = useCategories();
  const [showFilters, setShowFilters] = useState(false);
  const [requested, setRequested] = useState(false);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestParams = useRef<URLSearchParams>(params);
  const textInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    latestParams.current = params;
    const input = textInput.current;
    if (input && document.activeElement !== input) input.value = params.get("q") ?? "";
  }, [params]);
  useEffect(() => () => { if (pending.current) clearTimeout(pending.current); }, []);

  const query = apiParams(params);
  const results = useSearch(query);
  const window = selectedWindow(params.get("start"), params.get("end"));
  const windowParam = window && !results.isPlaceholderData ? winQuery(window) : undefined;
  const items = results.data?.pages.flatMap((page) => page.items) ?? [];
  const place: Place = params.has("lat") && params.has("lng")
    ? { lat: Number(params.get("lat")), lng: Number(params.get("lng")) }
    : { city: params.get("city") ?? undefined };
  const usingGps = place.lat !== undefined;
  const radius = Number(params.get("radiusKm") ?? 25);

  function update(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(latestParams.current);
    if (pending.current && textInput.current) {
      clearTimeout(pending.current);
      pending.current = null;
      const typedQuery = textInput.current.value.trim();
      if (typedQuery) next.set("q", typedQuery);
      else next.delete("q");
    }
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (next.toString() === latestParams.current.toString()) return;
    latestParams.current = next;
    setRequested(true);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  const filters = () => (
    <form key={params.toString()} className="space-y-5" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      update({
        category: String(data.get("category") || "") || undefined,
        maxDailyRate: toPaisa(data.get("maxDaily")),
        maxDeposit: toPaisa(data.get("maxDeposit")),
        delivery: data.get("delivery") ? "true" : undefined,
        radiusKm: usingGps ? String(data.get("radiusKm") ?? "25") : undefined,
      });
      setShowFilters(false);
    }}>
      <label className="block space-y-2 text-sm">
        <span className="font-semibold">{t("search.categories")}</span>
        <select name="category" defaultValue={params.get("category") ?? ""} className={inputStyles}>
          <option value="">{t("search.allCategories")}</option>
          {categories.data?.items.map((category) => <option key={category.slug} value={category.slug}>{locale === "ur" ? category.nameUr : category.nameEn}</option>)}
        </select>
      </label>
      {categories.isError && <Button variant="ghost" onClick={() => categories.refetch()}>{t("common.retry")}</Button>}
      {usingGps && (
        <label className="block space-y-2 text-sm">
          <span className="font-semibold">{t("search.radius")}</span>
          <select name="radiusKm" defaultValue={String(radius)} className={inputStyles}>
            {[...new Set([5, 10, 25, 50, 100, radius])].sort((a, b) => a - b).map((km) => <option key={km} value={km}>{km} {t("search.km")}</option>)}
          </select>
        </label>
      )}
      <label className="block space-y-2 text-sm">
        <span className="font-semibold">{t("search.maxDaily")}</span>
        <input name="maxDaily" type="number" min={1} inputMode="numeric" dir="ltr" defaultValue={toRupees(params.get("maxDailyRate"))} className={inputStyles} />
      </label>
      <label className="block space-y-2 text-sm">
        <span className="font-semibold">{t("search.maxDeposit")}</span>
        <input name="maxDeposit" type="number" min={0} inputMode="numeric" dir="ltr" defaultValue={toRupees(params.get("maxDeposit"))} className={inputStyles} />
      </label>
      <label className="rs-choice text-sm font-semibold">
        <input name="delivery" type="checkbox" defaultChecked={params.get("delivery") === "true"} />
        {t("search.deliveryOnly")}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{t("search.apply")}</Button>
        <Button variant="ghost" onClick={(event) => {
          event.currentTarget.form?.reset();
          update({ category: undefined, maxDailyRate: undefined, maxDeposit: undefined, delivery: undefined, radiusKm: undefined });
          setShowFilters(false);
        }}>{t("search.clear")}</Button>
      </div>
    </form>
  );

  const activeFilters = ["category", "maxDailyRate", "maxDeposit", "delivery"].filter((key) => params.has(key)).length;

  return (
    <div className="space-y-6">
      <PageHead title={t("nav.explore")}>
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <span className="sr-only sm:not-sr-only sm:text-muted">{t("search.sort")}</span>
          <select value={params.get("sort") ?? "relevance"} onChange={(event) => update({ sort: event.target.value === "relevance" ? undefined : event.target.value })}
            className="min-h-11 min-w-0 rounded-full border border-line bg-surface px-4 font-semibold">
            <option value="relevance">{t("search.sortRelevance")}</option>
            <option value="distance">{t("search.sortDistance")}</option>
            <option value="price">{t("search.sortPrice")}</option>
          </select>
        </label>
        <Sheet title={t("search.filters")} closeLabel={t("common.close")} open={showFilters} onOpenChange={setShowFilters}
          trigger={<Button variant="ghost"><SlidersHorizontal size={16} aria-hidden />{t("search.filters")}{activeFilters > 0 && <bdi className="grid size-5 place-items-center rounded-full bg-primary text-xs text-primary-fg">{activeFilters}</bdi>}</Button>}>
          {filters()}
        </Sheet>
      </PageHead>

      <div className="rs-panel grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-end">
        <form role="search" className="flex min-w-0 gap-2" onSubmit={(event) => {
          event.preventDefault();
          update({ q: textInput.current?.value.trim() || undefined });
        }}>
          <label className="relative min-w-0 flex-1">
            <Search size={18} className="pointer-events-none absolute inset-y-0 start-3.5 my-auto text-primary" aria-hidden />
            <span className="sr-only">{t("home.what")}</span>
            <input name="q" ref={textInput} dir="auto" defaultValue={params.get("q") ?? ""} placeholder={t("home.example")} maxLength={120}
              onChange={(event) => {
                if (pending.current) clearTimeout(pending.current);
                const value = event.currentTarget.value.trim();
                pending.current = setTimeout(() => {
                  pending.current = null;
                  update({ q: value || undefined });
                }, 250);
              }} className={`${inputStyles} ps-11 text-start`} />
          </label>
          <Button type="submit" className="min-h-12">{t("search.button")}</Button>
        </form>
        <LocationPicker value={place} onChange={(next) => update(next.lat !== undefined
          ? { lat: String(next.lat), lng: String(next.lng), city: undefined }
          : { city: next.city, lat: undefined, lng: undefined, radiusKm: undefined })} />
        <SearchDates value={window} onChange={(next) => {
          const selected = next ? new URLSearchParams(winQuery(next)) : null;
          update({ start: selected?.get("start") ?? undefined, end: selected?.get("end") ?? undefined });
        }}>
          <Button variant="ghost" className="min-h-12"><CalendarDays size={17} aria-hidden />{window ? pkDateTime(new Date(params.get("start")!), locale) : t("home.date")}</Button>
        </SearchDates>
      </div>

      <nav aria-label={t("search.categories")} className="rs-strip -mx-4 px-4 sm:mx-0 sm:px-0">
        <button type="button" className="rs-chip" aria-pressed={!params.get("category")} onClick={() => update({ category: undefined })}>{t("search.allCategories")}</button>
        {categories.data?.items.map((category) => <button key={category.slug} type="button" className="rs-chip" aria-pressed={params.get("category") === category.slug} onClick={() => update({ category: category.slug })}>{locale === "ur" ? category.nameUr : category.nameEn}</button>)}
      </nav>
      <section className="min-w-0" aria-busy={results.isFetching} aria-label={t("search.results")}>
          {results.isPlaceholderData && <p role="status" className="mb-3 text-sm text-muted">{t("search.refreshing")}</p>}
          {(results.isError || results.fetchStatus === "paused") && (
            <Alert tone="error">{t(results.fetchStatus === "paused" ? "search.offline" : "search.error")} <Button variant="ghost" onClick={() => results.refetch()}>{t("common.retry")}</Button></Alert>
          )}
          <div className="@container">
            <div className="grid gap-x-5 gap-y-8 @min-[31rem]:grid-cols-2 @min-[56rem]:grid-cols-3 @min-[78rem]:grid-cols-4">
              {results.isPending && results.fetchStatus !== "paused" && Array.from({ length: 6 }, (_, index) => <CardSkeleton key={index} />)}
              {items.map((item, index) => (
                <ResultReveal key={`${results.isPlaceholderData ? "stale" : query.toString()}/${item.id}`} index={index} requested={requested && !results.isPlaceholderData}>
                  <ListingCard item={item} window={windowParam} />
                </ResultReveal>
              ))}
            </div>
          </div>
          {results.isSuccess && !results.isPlaceholderData && items.length === 0 && (
            <div className="rs-panel flex flex-col items-center gap-4 py-12 text-center">
              <span className="grid size-16 place-items-center rounded-full bg-accent text-primary"><SearchX size={26} aria-hidden /></span>
              <h2 className="text-xl font-bold">{t("search.empty")}</h2>
              {window && <Button variant="ghost" onClick={() => update({ start: undefined, end: undefined })}>{t("home.clearDates")}</Button>}
              {usingGps && radius < 500 && <Button variant="ghost" onClick={() => update({ radiusKm: String(Math.min(500, radius * 2)) })}>{fmt(t("search.widen"), { km: Math.min(500, radius * 2) })}</Button>}
              <p className="text-sm text-muted">{t("search.tryCities")}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {CITIES.filter((city) => city.slug !== place.city).slice(0, 7).map((city) => (
                  <Button key={city.slug} variant="ghost" onClick={() => update({ city: city.slug, lat: undefined, lng: undefined, radiusKm: undefined })}>
                    {locale === "ur" ? city.nameUr : city.nameEn}
                  </Button>
                ))}
              </div>
              <Button asChild><Link href="/assistant"><Sparkles size={16} aria-hidden />{t("home.help")}</Link></Button>
            </div>
          )}
          {results.hasNextPage && !results.isPlaceholderData && <div className="mt-10 text-center">
            <Button variant="ghost" size="large" onClick={() => results.fetchNextPage()} disabled={results.isFetchingNextPage}>{t(results.isFetchingNextPage ? "common.loading" : "search.loadMore")}</Button>
          </div>}
      </section>
    </div>
  );
}
