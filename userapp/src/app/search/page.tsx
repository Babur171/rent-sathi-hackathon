"use client";
import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CITIES } from "@rentsathi/shared";
import { useI18n } from "@/components/i18n-provider";
import { LocationPicker, type Place } from "@/components/location-picker";
import { CardSkeleton, ListingCard } from "@/components/listing-card";
import { Alert, Button } from "@/components/ui";
import { apiParams, useCategories, useSearch } from "@/lib/catalog";

export default function SearchPage() {
  return (
    <Suspense>
      <SearchInner />
    </Suspense>
  );
}

const toRupees = (paisa: string | null) => (paisa ? String(Number(paisa) / 100) : "");
const toPaisa = (rupees: string) => (rupees && Number(rupees) > 0 ? String(Math.round(Number(rupees) * 100)) : "");

function SearchInner() {
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const cats = useCategories();
  const [showFilters, setShowFilters] = useState(false);

  const query = apiParams(params);
  const results = useSearch(query);

  /** All filter state lives in the URL. */
  const update = (changes: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  };

  const place: Place = params.get("lat")
    ? { lat: Number(params.get("lat")), lng: Number(params.get("lng")) }
    : { city: params.get("city") ?? undefined };
  const usingGps = place.lat !== undefined;
  const radius = Number(params.get("radiusKm") ?? 25);
  const items = results.data?.pages.flatMap((p) => p.items) ?? [];

  const filters = (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        update({
          category: String(f.get("category") || "") || undefined,
          maxDailyRate: toPaisa(String(f.get("maxDaily") ?? "")) || undefined,
          maxDeposit: toPaisa(String(f.get("maxDeposit") ?? "")) || undefined,
          delivery: f.get("delivery") ? "true" : undefined,
          radiusKm: usingGps ? String(f.get("radiusKm") ?? "25") : undefined,
        });
        setShowFilters(false);
      }}
    >
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("search.categories")}</span>
        <select name="category" defaultValue={params.get("category") ?? ""} className="min-h-11 w-full rounded-md border border-line bg-surface px-2">
          <option value="">{t("search.allCategories")}</option>
          {cats.data?.items.map((c) => <option key={c.slug} value={c.slug}>{c.nameEn}</option>)}
        </select>
      </label>
      {usingGps && (
        <label className="block space-y-1 text-sm">
          <span className="font-medium">{t("search.radius")}</span>
          <select name="radiusKm" defaultValue={String(radius)} className="min-h-11 w-full rounded-md border border-line bg-surface px-2">
            {[5, 10, 25, 50, 100].map((km) => <option key={km} value={km}>{km} km</option>)}
          </select>
        </label>
      )}
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("search.maxDaily")}</span>
        <input name="maxDaily" type="number" min={1} inputMode="numeric" dir="ltr" defaultValue={toRupees(params.get("maxDailyRate"))} className="min-h-11 w-full rounded-md border border-line bg-surface px-3" />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">{t("search.maxDeposit")}</span>
        <input name="maxDeposit" type="number" min={0} inputMode="numeric" dir="ltr" defaultValue={toRupees(params.get("maxDeposit"))} className="min-h-11 w-full rounded-md border border-line bg-surface px-3" />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input name="delivery" type="checkbox" defaultChecked={params.get("delivery") === "true"} className="size-5" />
        {t("search.deliveryOnly")}
      </label>
      <div className="flex gap-2">
        <Button type="submit">{t("search.apply")}</Button>
        <Button type="button" variant="ghost" onClick={() => update({ category: undefined, maxDailyRate: undefined, maxDeposit: undefined, delivery: undefined, radiusKm: undefined })}>
          {t("search.clear")}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-4">
      <form
        role="search"
        className="space-y-3 rounded-lg border border-line bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: String(new FormData(e.currentTarget).get("q") ?? "").trim() || undefined });
        }}
      >
        <LocationPicker
          value={place}
          onChange={(p) => update(p.lat !== undefined ? { lat: String(p.lat), lng: String(p.lng), city: undefined } : { city: p.city, lat: undefined, lng: undefined, radiusKm: undefined })}
        />
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="q">{t("search.placeholder")}</label>
          <input id="q" name="q" key={params.get("q") ?? ""} defaultValue={params.get("q") ?? ""} placeholder={t("search.placeholder")} maxLength={120}
            className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3" />
          <Button type="submit">{t("search.button")}</Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t("search.results")}</h1>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-muted">{t("search.sort")}</span>
            <select value={params.get("sort") ?? "relevance"} onChange={(e) => update({ sort: e.target.value === "relevance" ? undefined : e.target.value })}
              className="min-h-11 rounded-md border border-line bg-surface px-2">
              <option value="relevance">{t("search.sortRelevance")}</option>
              <option value="distance">{t("search.sortDistance")}</option>
              <option value="price">{t("search.sortPrice")}</option>
            </select>
          </label>
          <Button variant="ghost" className="md:hidden" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>{t("search.filters")}</Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <aside className={`${showFilters ? "block" : "hidden"} rounded-lg border border-line bg-surface p-4 md:block`} aria-label={t("search.filters")}>
          {filters}
        </aside>

        <section aria-live="polite">
          {results.isError && (
            <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => results.refetch()}>{t("common.retry")}</Button></Alert>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {results.isPending && Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}
            {items.map((it) => <ListingCard key={it.id} item={it} />)}
          </div>

          {results.isSuccess && items.length === 0 && (
            <div className="space-y-3 rounded-lg border border-line bg-surface p-5">
              <p>{t("search.empty")}</p>
              {/* Wider radius / other cities only when the renter chooses — never applied silently. */}
              {usingGps && radius < 500 && (
                <Button variant="ghost" onClick={() => update({ radiusKm: String(Math.min(500, radius * 2)) })}>
                  {t("search.widen").replace("{km}", String(Math.min(500, radius * 2)))}
                </Button>
              )}
              <p className="text-sm text-muted">{t("search.tryCities")}</p>
              <div className="flex flex-wrap gap-2">
                {CITIES.filter((c) => c.slug !== place.city).slice(0, 6).map((c) => (
                  <button key={c.slug} className="min-h-11 rounded-full border border-line px-3 text-sm hover:border-primary"
                    onClick={() => update({ city: c.slug, lat: undefined, lng: undefined, radiusKm: undefined })}>
                    {c.nameEn}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.hasNextPage && (
            <div className="mt-4 text-center">
              <Button variant="ghost" onClick={() => results.fetchNextPage()} disabled={results.isFetchingNextPage}>
                {results.isFetchingNextPage ? t("common.loading") : t("search.loadMore")}
              </Button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
