"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { CITIES, type ListingDetail, type PackageView, type QuoteView } from "@rentsathi/shared";
import { api, ApiRequestError } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { checkoutHref, newKey, postIdem, type Fulfillment, type PaymentSession, type Slot } from "@/lib/booking";
import { fmt, money, pkDateTime, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, Field } from "@/components/ui";
import { methodKey, Row } from "@/components/availability";
import { defaultWin, WindowPicker, winRange, type Win } from "@/components/window-picker";

const HOUR = 3_600_000;
const SLOT_REACH = 18 * HOUR;
const pkDate = (d: Date, days = 0) => new Date(d.getTime() + 5 * HOUR + days * 86_400_000).toISOString().slice(0, 10);

/** Start/end from the URL → the picker's date, hour and length (Pakistan time). */
function winFrom(start: string | null, end: string | null): Win {
  const s = start ? new Date(start) : null;
  const e = end ? new Date(end) : null;
  if (!s || !e || isNaN(+s) || isNaN(+e) || e <= s) return defaultWin();
  const local = new Date(s.getTime() + 5 * HOUR);
  return { date: local.toISOString().slice(0, 10), hour: local.getUTCHours() + local.getUTCMinutes() / 60, minutes: Math.round((+e - +s) / 60_000) };
}

type Addr = { line: string; area: string; city: string; contactName: string; contactPhone: string; notes: string; lat?: number; lng?: number; gps: boolean };
type ErrBody = { message?: string; fieldErrors?: Record<string, string[]>; requote?: boolean; pickupAvailable?: boolean; alternative?: { start: string; end: string } | null; unavailable?: { title: string; needed: number; free: number }[] };

export default function CheckoutPage() {
  return <Suspense><Checkout /></Suspense>;
}

function Checkout() {
  const { t, locale } = useI18n();
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const me = useMe();
  const listingSlug = sp.get("listing");
  const pkgSlug = sp.get("package");
  const extras = useMemo(() => (sp.get("extras") ?? "").split(",").filter(Boolean), [sp]);

  const [win, setWin] = useState<Win>(() => winFrom(sp.get("start"), sp.get("end")));
  const [qty, setQty] = useState(1);
  const [outbound, setOutbound] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [ret, setRet] = useState<"SELF_RETURN" | "COLLECTION">("SELF_RETURN");
  const [addr, setAddr] = useState<Addr>({ line: "", area: "", city: "", contactName: "", contactPhone: "", notes: "", gps: false });
  const [outSlot, setOutSlot] = useState<string>("");
  const [retSlot, setRetSlot] = useState<string>("");
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [err, setErr] = useState<ErrBody | null>(null);
  const [busy, setBusy] = useState(false);
  const holdKey = useRef<string>(newKey());
  const quoteRequest = useRef<AbortController | null>(null);
  const submission = useRef(false);
  const summary = useRef<HTMLHeadingElement>(null);
  const [expired, setExpired] = useState(false);
  const [holding, setHolding] = useState(false);

  useEffect(() => () => quoteRequest.current?.abort(), []);
  useEffect(() => {
    if (!quote) return;
    summary.current?.focus();
    const timeout = setTimeout(() => setExpired(true), Math.max(0, +new Date(quote.expiresAt) - Date.now()));
    return () => clearTimeout(timeout);
  }, [quote]);

  const listing = useQuery({
    queryKey: ["listing", listingSlug],
    enabled: !!listingSlug,
    queryFn: () => api<ListingDetail>(`/listings/${encodeURIComponent(listingSlug!)}`),
  });
  const pkg = useQuery({
    queryKey: ["package", pkgSlug],
    enabled: !!pkgSlug,
    queryFn: () => api<PackageView>(`/packages/${encodeURIComponent(pkgSlug!)}`),
  });
  const target: Record<string, string> | null = listing.data ? { listingId: listing.data.id } : pkg.data ? { packageId: pkg.data.id } : null;
  const { start, end } = winRange(win);

  // Van slots can sit the day before the start or the day after the end.
  const days = useMemo(() => [...new Set([pkDate(start, -1), pkDate(start), pkDate(end), pkDate(end, 1)])], [start, end]);
  const ful = useQueries({
    queries: days.map((d) => ({
      queryKey: ["fulfillment", target, d],
      enabled: !!target,
      queryFn: () => api<Fulfillment>(`/fulfillment?${new URLSearchParams({ ...target!, date: d })}`),
    })),
  });
  const f = ful[0]?.data;
  const allSlots = (k: "outboundSlots" | "returnSlots") => ful.flatMap((x) => x.data?.[k] ?? []);
  const outSlots = allSlots("outboundSlots").filter((s) => +new Date(s.startsAt) <= +start && +start - +new Date(s.startsAt) <= SLOT_REACH).slice(-4);
  const retSlots = allSlots("returnSlots").filter((s) => +new Date(s.startsAt) >= +end && +new Date(s.startsAt) - +end <= SLOT_REACH).slice(0, 4);
  const needsVan = outbound === "DELIVERY" || ret === "COLLECTION";

  const changed = () => {
    quoteRequest.current?.abort();
    quoteRequest.current = null;
    setBusy(false);
    setQuote(null);
    setAccepted(false);
    setErr(null);
  };

  if (me.isPending) return <p role="status" className="text-muted">{t("common.loading")}</p>;
  if (me.isError) return <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => me.refetch()}>{t("common.retry")}</Button></Alert>;
  if (me.data === null) {
    return (
      <Card className="mx-auto max-w-md space-y-3 text-center">
        <p>{t("co.signIn")}</p>
        <Link href={`/auth?next=${encodeURIComponent(`${path}?${sp}`)}`} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-medium text-primary-fg">{t("common.signIn")}</Link>
      </Card>
    );
  }
  if ((!listingSlug && !pkgSlug) || listing.isError || pkg.isError) return <Alert tone="error">{t("detail.notFound")}</Alert>;
  if (!target) return <p className="text-muted">{t("common.loading")}</p>;

  const title = listing.data ? titleOf(listing.data, locale) : titleOf(pkg.data!, locale);
  const lines = listing.data
    ? [`${qty} × ${titleOf(listing.data, locale)}`]
    : pkg.data!.components.filter((c) => !c.optional || extras.includes(c.listing.id)).map((c) => `${c.quantity} × ${titleOf(c.listing, locale)}`);

  const getQuote = async () => {
    if (quoteRequest.current || submission.current) return;
    const request = new AbortController();
    quoteRequest.current = request;
    setBusy(true);
    setErr(null);
    setAccepted(false);
    setQuote(null);
    try {
      const body = {
        ...(listing.data ? { items: [{ listingId: listing.data.id, quantity: qty }] } : { packageId: pkg.data!.id, extras }),
        start: start.toISOString(), end: end.toISOString(), outbound, returnMethod: ret,
        ...(needsVan ? {
          address: {
            line: addr.line, area: addr.area, city: addr.city, contactName: addr.contactName, contactPhone: addr.contactPhone,
            latitude: addr.lat ?? 0, longitude: addr.lng ?? 0, ...(addr.notes ? { notes: addr.notes } : {}),
          },
        } : {}),
        ...(outbound === "DELIVERY" && outSlot ? { outboundSlotId: outSlot } : {}),
        ...(ret === "COLLECTION" && retSlot ? { returnSlotId: retSlot } : {}),
      };
      const next = await api<QuoteView>("/quotes", { method: "POST", body: JSON.stringify(body), signal: request.signal });
      if (request.signal.aborted) return;
      setExpired(false);
      setQuote(next);
      holdKey.current = newKey();
    } catch (e) {
      if (request.signal.aborted) return;
      setErr(e instanceof ApiRequestError ? (e.body as ErrBody) ?? { message: e.message } : { message: t("search.error") });
    } finally {
      if (quoteRequest.current === request) {
        quoteRequest.current = null;
        setBusy(false);
      }
    }
  };

  const reserve = async () => {
    if (!quote || !accepted || submission.current || expired) return;
    submission.current = true;
    setHolding(true);
    setBusy(true);
    setErr(null);
    try {
      const b = await postIdem<{ bookingId: string }>("/bookings", holdKey.current, { quoteId: quote.id, policyVersion: quote.policy.version, acceptPolicy: true });
      const pay = await postIdem<PaymentSession>(`/bookings/${b.bookingId}/payment`, `pay-${holdKey.current}`);
      const u = new URL(pay.checkoutUrl);
      router.push(`${u.pathname}${u.search}`);
    } catch (e) {
      const body = e instanceof ApiRequestError ? (e.body as ErrBody) : null;
      if (body?.requote) setQuote(null);
      setErr(body ?? { message: t("search.error") });
      submission.current = false;
      setHolding(false);
      setBusy(false);
    }
  };

  const applyAlternative = (a: { start: string; end: string }) => {
    setWin(winFrom(a.start, a.end));
    changed();
    router.replace(checkoutHref({ listing: listingSlug ?? undefined, pkg: pkgSlug ?? undefined, extras, start: new Date(a.start), end: new Date(a.end) }));
  };

  const fe = (k: string) => err?.fieldErrors?.[k]?.[0] ?? err?.fieldErrors?.[`address.${k}`]?.[0];

  return (
    <div className="rs-checkout-layout pb-28 md:pb-0">
      <header className="rs-checkout-header">
        <span className="rs-checkout-eyebrow">RentSathi / {t("co.title")}</span>
        <h1 className="rs-title">{t("co.title")}</h1>
        <p>{title}</p>
      </header>
      <section className="rs-checkout-steps min-w-0 space-y-4">
        <fieldset disabled={holding} className="min-w-0 space-y-4">
        <Card className="rs-checkout-step space-y-2">
          <h2 className="font-semibold">{title}</h2>
          <ul className="text-sm text-muted">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
          {listing.data && (
            <label className="block max-w-40 text-sm">
              <span className="font-medium">{t("co.quantity")}</span>
              <input type="number" min={1} max={50} value={qty} onChange={(e) => { setQty(Math.max(1, Math.min(50, Number(e.target.value) || 1))); changed(); }}
                className="min-h-11 w-full rounded-md border border-line bg-surface px-3" />
            </label>
          )}
        </Card>

        <Card className="rs-checkout-step space-y-2">
          <WindowPicker value={win} onChange={(w) => { setWin(w); setOutSlot(""); setRetSlot(""); changed(); }} />
          <p className="text-xs text-muted">{t("when.returns")}: {pkDateTime(end, locale)}</p>
          {fe("start") && <p className="text-sm text-danger">{fe("start")}</p>}
          {fe("end") && <p className="text-sm text-danger">{fe("end")}</p>}
        </Card>

        <Card className="rs-checkout-step space-y-3">
          <fieldset className="space-y-2">
            <legend className="mb-1 font-semibold">{t("co.how")}</legend>
            <Radio name="out" checked={outbound === "PICKUP"} onChange={() => { setOutbound("PICKUP"); changed(); }} label={t("co.pickup")} disabled={f && !f.selfPickup} />
            <Radio name="out" checked={outbound === "DELIVERY"} onChange={() => { setOutbound("DELIVERY"); changed(); }} label={fmt(t("co.delivery"), { fee: money(f?.deliveryFee ?? 0) })} disabled={!f?.delivery} />
            <div className="h-1" />
            <Radio name="ret" checked={ret === "SELF_RETURN"} onChange={() => { setRet("SELF_RETURN"); changed(); }} label={t("co.selfReturn")} disabled={f && !f.selfPickup} />
            <Radio name="ret" checked={ret === "COLLECTION"} onChange={() => { setRet("COLLECTION"); changed(); }} label={fmt(t("co.collection"), { fee: money(f?.deliveryFee ?? 0) })} disabled={!f?.delivery} />
          </fieldset>
          {f && !f.delivery && <p className="text-sm text-muted">{t("co.noDelivery")}</p>}
          {f?.delivery && <p className="text-sm text-muted">{fmt(t("co.radius"), { km: f.serviceRadiusKm, area: `${f.area}, ${f.city}` })}</p>}
          {fe("outbound") && <p className="text-sm text-danger">{fe("outbound")}</p>}
        </Card>

        {needsVan && (
          <Card className="rs-checkout-step space-y-3">
            <h2 className="font-semibold">{t("co.address")}</h2>
            <Field label={t("co.addrLine")} name="line" value={addr.line} error={fe("line")} onChange={(e) => { setAddr({ ...addr, line: e.target.value }); changed(); }} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("co.addrArea")} name="area" value={addr.area} error={fe("area")} onChange={(e) => { setAddr({ ...addr, area: e.target.value }); changed(); }} />
              <label className="space-y-1 text-sm">
                <span className="block font-medium">{t("co.addrCity")}</span>
                <select className="min-h-11 w-full rounded-md border border-line bg-surface px-2" value={addr.city}
                  onChange={(e) => {
                    const c = CITIES.find((x) => x.nameEn === e.target.value);
                    setAddr({ ...addr, city: e.target.value, ...(addr.gps ? {} : { lat: c?.lat, lng: c?.lng }) });
                    changed();
                  }}>
                  <option value="">{t("search.chooseCity")}</option>
                  {CITIES.map((c) => <option key={c.slug} value={c.nameEn}>{locale === "ur" ? c.nameUr : c.nameEn}</option>)}
                </select>
              </label>
            </div>
            <GpsButton gps={addr.gps} onPlace={(lat, lng) => { setAddr({ ...addr, lat, lng, gps: true }); changed(); }} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("co.contactName")} name="contactName" autoComplete="name" value={addr.contactName} error={fe("contactName")} onChange={(e) => { setAddr({ ...addr, contactName: e.target.value }); changed(); }} />
              <Field label={t("co.contactPhone")} name="contactPhone" type="tel" inputMode="tel" autoComplete="tel" placeholder="03001234567" value={addr.contactPhone} error={fe("contactPhone")} onChange={(e) => { setAddr({ ...addr, contactPhone: e.target.value }); changed(); }} />
            </div>
            <Field label={t("co.notes")} name="notes" value={addr.notes} onChange={(e) => { setAddr({ ...addr, notes: e.target.value }); changed(); }} />
            {fe("address") && (
              <Alert tone="error">
                <p>{fe("address")}</p>
                {err?.pickupAvailable && <Button variant="ghost" className="mt-2" onClick={() => { setOutbound("PICKUP"); setRet("SELF_RETURN"); changed(); }}>{t("co.tryPickup")}</Button>}
              </Alert>
            )}

            {outbound === "DELIVERY" && <SlotPicker legend={t("co.outSlot")} slots={outSlots} value={outSlot} error={fe("outboundSlotId")} onChange={(v) => { setOutSlot(v); changed(); }} />}
            {ret === "COLLECTION" && <SlotPicker legend={t("co.retSlot")} slots={retSlots} value={retSlot} error={fe("returnSlotId")} onChange={(v) => { setRetSlot(v); changed(); }} />}
          </Card>
        )}
        </fieldset>
      </section>

      <aside className="rs-checkout-sidebar space-y-3 md:sticky md:top-4 md:self-start">
        <Card className="rs-checkout-summary space-y-3">
          {!quote && <h2 className="font-semibold">{t("co.summary")}</h2>}
          {err && !fe("address") && (
            <Alert tone={err.requote || err.unavailable ? "pending" : "error"}>
              <p>{err.requote ? t("co.requote") : err.message}</p>
              {err.unavailable?.map((u) => <p key={u.title}>{fmt(t("co.short"), { item: u.title, free: u.free, need: u.needed })}</p>)}
              {err.alternative && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span>{fmt(t("co.alternative"), { when: pkDateTime(err.alternative.start, locale) })}</span>
                  <Button variant="ghost" onClick={() => applyAlternative(err.alternative!)}>{t("co.useAlternative")}</Button>
                </div>
              )}
            </Alert>
          )}
          {quote && (
            <div className="space-y-3" aria-live="polite">
              <h2 ref={summary} tabIndex={-1} className="font-semibold">{t("co.summary")}</h2>
              {expired && <Alert tone="pending">{t("co.requote")}</Alert>}
              <dl className="space-y-1 text-sm">
                {quote.lines.map((l) => <Row key={l.listingId} label={`${l.quantity} × ${l.title} (${t(methodKey(l.method))})`} value={money(l.rent)} />)}
                {quote.discount > 0 && <Row label={t("price.discount")} value={`− ${money(quote.discount)}`} />}
                {quote.deliveryFee > 0 && <Row label={t("co.deliveryFee")} value={money(quote.deliveryFee)} />}
                {quote.collectionFee > 0 && <Row label={t("co.collectionFee")} value={money(quote.collectionFee)} />}
                <Row label={t("co.total")} value={money(quote.total)} />
                <Row label={t("price.deposit")} value={money(quote.deposit)} />
                <Row strong label={t("co.totalDue")} value={money(quote.totalDue)} />
              </dl>
              <p className="text-xs text-muted">{t("co.depositNote")} {fmt(t("co.quoteExpires"), { time: pkDateTime(quote.expiresAt, locale) })}</p>
              <details className="rounded-md border border-line p-3 text-sm">
                <summary className="cursor-pointer font-medium">{t("co.policy")}: {quote.policy.title}</summary>
                <p className="mt-2 whitespace-pre-line text-muted">{quote.policy.body}</p>
              </details>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" disabled={holding || expired} checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                <span>{fmt(t("co.accept"), { v: quote.policy.version })}</span>
              </label>
            </div>
          )}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-lg md:static md:border-0 md:p-0 md:shadow-none">
            {quote && !expired && <p className="mb-2 flex flex-wrap justify-between gap-1 text-sm font-semibold md:hidden">
              {t("co.totalDue")}<bdi>{money(quote.totalDue)}</bdi>
            </p>}
            {quote && !expired
              ? <Button className="w-full whitespace-normal" disabled={!accepted || busy} onClick={reserve}>{busy ? t("common.loading") : t("co.reserve")}</Button>
              : <Button className="w-full" disabled={busy} onClick={getQuote}>{busy ? t("common.loading") : t("co.getQuote")}</Button>}
          </div>
        </Card>
      </aside>
    </div>
  );
}

function Radio({ name, checked, onChange, label, disabled }: { name: string; checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <label className={`flex min-h-11 items-center gap-2 rounded-md border px-3 ${checked ? "border-primary" : "border-line"} ${disabled ? "opacity-50" : ""}`}>
      <input type="radio" name={name} className="size-5" checked={checked} disabled={disabled} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

function SlotPicker({ legend, slots, value, onChange, error }: { legend: string; slots: Slot[]; value: string; onChange: (v: string) => void; error?: string }) {
  const { t } = useI18n();
  const time = (iso: string) => new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      {slots.length === 0 ? <p className="text-sm text-muted">{t("co.noSlots")}</p> : (
        <div className="grid grid-cols-2 gap-2">
          {slots.map((s) => (
            <label key={s.id} className={`flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm ${value === s.id ? "border-primary" : "border-line"} ${s.remaining === 0 ? "opacity-50" : ""}`}>
              <input type="radio" className="size-4" checked={value === s.id} disabled={s.remaining === 0} onChange={() => onChange(s.id)} />
              <span>{pkDateTime(s.startsAt).replace(/,?\s[\d:]+\s?[ap]m$/i, "")} {time(s.startsAt)}–{time(s.endsAt)}</span>
              <span className="ms-auto text-xs text-muted">{s.remaining === 0 ? t("co.slotFull") : fmt(t("co.slotLeft"), { n: s.remaining })}</span>
            </label>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </fieldset>
  );
}

function GpsButton({ gps, onPlace }: { gps: boolean; onPlace: (lat: number, lng: number) => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "locating" | "denied">("idle");
  const locate = () => {
    if (!navigator.geolocation) return setState("denied");
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      (p) => { setState("idle"); onPlace(+p.coords.latitude.toFixed(5), +p.coords.longitude.toFixed(5)); },
      () => setState("denied"),
      { timeout: 10_000 },
    );
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Button variant="ghost" type="button" onClick={locate} disabled={state === "locating"}>{t("co.useLocation")}</Button>
      {gps ? <span className="text-success">✓ {t("co.locationSet")}</span> : <span className="text-muted">{state === "denied" ? t("co.gpsDenied") : t("co.locationNeeded")}</span>}
    </div>
  );
}
