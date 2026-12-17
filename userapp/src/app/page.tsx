"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { LocationPicker, type Place } from "@/components/location-picker";
import { CardSkeleton, ListingCard } from "@/components/listing-card";
import { Alert, Button } from "@/components/ui";
import { useMe } from "@/lib/auth";
import { useCategories, useSearch } from "@/lib/catalog";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useCompare } from "@/lib/compare";
import { fmt, mediaUrl, money, titleOf } from "@/lib/format";

type Kit = { id: string; slug: string; titleEn: string; titleUr: string | null; discountBps: number; city: string; area: string; itemCount: number; fromPrice: number; photos: string[] };

const PLACE_KEY = "rs_last_place"; // convenience only; never used for anything that matters

function placeParams(p: Place) {
  const sp = new URLSearchParams();
  if (p.lat !== undefined && p.lng !== undefined) {
    sp.set("lat", String(p.lat));
    sp.set("lng", String(p.lng));
  } else if (p.city) sp.set("city", p.city);
  return sp;
}

export default function Home() {
  const { t } = useI18n();
  const me = useMe();
  const router = useRouter();
  const cats = useCategories();
  const [place, setPlace] = useState<Place>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "{}");
      if (saved && typeof saved === "object") setPlace(saved);
    } catch { /* ignore */ }
  }, []);
  const choose = (p: Place) => {
    setPlace(p);
    localStorage.setItem(PLACE_KEY, JSON.stringify(p));
  };

  const hasPlace = place.city !== undefined || place.lat !== undefined;
  const nearbyParams = placeParams(place);
  nearbyParams.set("limit", "8");
  const nearby = useSearch(nearbyParams, hasPlace);

  const go = (extra: Record<string, string>) => {
    const sp = placeParams(place);
    for (const [k, v] of Object.entries(extra)) if (v) sp.set(k, v);
    router.push(`/search?${sp.toString()}`);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-primary">RentSathi</p>
          <h1 className="text-2xl font-semibold sm:text-3xl">{t("home.title")}</h1>
          <p className="text-muted">{t("home.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          {me.data === null && (
            <Link href="/auth" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("common.signIn")}</Link>
          )}
          {me.data && <Link href="/account" className="min-h-11 py-2.5 text-sm underline">{me.data.name}</Link>}
        </div>
      </header>

      <form
        role="search"
        className="space-y-3 rounded-lg border border-line bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          go({ q: q.trim() });
        }}
      >
        <LocationPicker value={place} onChange={choose} />
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="home-q">{t("search.placeholder")}</label>
          <input id="home-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search.placeholder")}
            className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3" maxLength={120} />
          <Button type="submit">{t("search.button")}</Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href="/assistant" className="inline-flex min-h-11 items-center font-medium text-primary underline">✦ {t("asst.cta")}</Link>
        <CompareLink />
      </div>

      <section aria-labelledby="cats">
        <h2 id="cats" className="mb-3 font-semibold">{t("search.categories")}</h2>
        {cats.isError && <Button variant="ghost" onClick={() => cats.refetch()}>{t("common.retry")}</Button>}
        <ul className="flex flex-wrap gap-2">
          {cats.data?.items.map((c) => (
            <li key={c.slug}>
              <button onClick={() => go({ category: c.slug })} className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm hover:border-primary hover:text-primary">
                {c.nameEn}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Kits city={place.city} />

      {hasPlace && (
        <section aria-labelledby="nearby">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="nearby" className="font-semibold">{t("search.nearby")}</h2>
            <button onClick={() => go({})} className="min-h-11 text-sm text-primary underline">{t("search.results")} →</button>
          </div>
          {nearby.isError && (
            <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => nearby.refetch()}>{t("common.retry")}</Button></Alert>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {nearby.isPending && Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)}
            {nearby.data?.pages[0]?.items.map((it) => <ListingCard key={it.id} item={it} />)}
          </div>
          {nearby.data && nearby.data.pages[0]?.items.length === 0 && <p className="text-muted">{t("search.empty")}</p>}
        </section>
      )}
    </div>
  );
}

function CompareLink() {
  const { t } = useI18n();
  const c = useCompare();
  if (!c.ids.length) return null;
  return <Link href={`/compare?ids=${c.ids.join(",")}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">{fmt(t("compare.open"), { n: c.ids.length })}</Link>;
}

/** Ready-made kits in the chosen city (all cities when none is chosen or GPS is used). */
function Kits({ city }: { city?: string }) {
  const { t } = useI18n();
  const q = useQuery({
    queryKey: ["kits", city ?? ""],
    queryFn: () => api<{ items: Kit[] }>(`/packages?limit=6${city ? `&city=${city}` : ""}`),
  });
  if (!q.data?.items.length) return null;
  return (
    <section aria-labelledby="kits">
      <h2 id="kits" className="mb-3 font-semibold">{t("pkg.kits")}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        {q.data.items.map((k) => (
          <li key={k.id}>
            <Link href={`/packages/${k.slug}`} className="block overflow-hidden rounded-lg border border-line bg-surface hover:border-primary">
              <div className="flex h-24 bg-canvas">
                {k.photos.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element -- served by the API host
                  <img key={p} src={mediaUrl(p)!} alt="" loading="lazy" className="h-full min-w-0 flex-1 object-cover" />
                ))}
              </div>
              <div className="space-y-1 p-3 text-sm">
                <h3 className="font-semibold">{titleOf(k)}</h3>
                <p className="text-muted">{k.area}, {k.city} · {fmt(t("pkg.items"), { n: k.itemCount })}</p>
                <p><span className="font-medium">{fmt(t("pkg.fromDay"), { price: money(k.fromPrice) })}</span></p>
                {k.discountBps > 0 && <p className="text-xs font-medium text-primary">{fmt(t("pkg.off"), { p: k.discountBps / 100 })}</p>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
