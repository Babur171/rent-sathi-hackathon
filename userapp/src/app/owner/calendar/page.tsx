"use client";
import { CalendarDays as HeadingIcon, CalendarX2, ChevronLeft, ChevronRight } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, inputStyles, PageLoading, Pill } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { fmt, useOrg, type ListingRow } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

type View = "day" | "week" | "month";
type State = "HELD" | "RESERVED" | "OUT" | "RETURNED" | "MAINTENANCE" | "BLOCKED";
type Unit = { id: string; assetTag: string; status: string; listing: { id: string; titleEn: string; branchId: string } };
type Alloc = { id: string; unitId: string; state: State; occupiedFrom: string; occupiedUntil: string; reason: string | null };
type CalendarData = { units: Unit[]; allocations: Alloc[] };

// Branches are in Pakistan: UTC+5 all year. Dates in this page are PKT calendar dates.
const PK = 5 * 3_600_000;
const DAY = 86_400_000;
const pkMidnight = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - PK);
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const todayPk = () => new Date(Date.now() + PK).toISOString().slice(0, 10);
const localInputToUtc = (v: string) => new Date(Date.parse(`${v}:00Z`) - PK);

const STATE_STYLE: Record<State, string> = {
  HELD: "border border-pending bg-pending-bg text-pending",
  RESERVED: "bg-primary text-primary-fg",
  OUT: "bg-info text-surface",
  RETURNED: "bg-info-bg text-info",
  MAINTENANCE: "border border-danger bg-danger-bg text-danger [background-image:repeating-linear-gradient(45deg,transparent_0_6px,rgba(220,38,38,.12)_6px_12px)]",
  BLOCKED: "bg-line text-ink",
};

function rangeOf(view: View, anchor: string) {
  if (view === "day") return { start: anchor, days: 1 };
  if (view === "week") {
    const dow = new Date(`${anchor}T00:00:00Z`).getUTCDay();
    return { start: addDays(anchor, -((dow + 6) % 7)), days: 7 }; // weeks start on Monday
  }
  const first = `${anchor.slice(0, 7)}-01`;
  const [y, m] = first.split("-").map(Number);
  return { start: first, days: new Date(Date.UTC(y!, m!, 0)).getUTCDate() };
}

export default function CalendarPage() {
  return <Calendar />;
}

function Calendar() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const qc = useQueryClient();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(todayPk);
  const [branchId, setBranchId] = useState("");
  const [listingId, setListingId] = useState("");
  const [blocking, setBlocking] = useState(false);

  const { start, days } = rangeOf(view, anchor);
  const from = pkMidnight(start);
  const to = new Date(from.getTime() + days * DAY);
  const span = to.getTime() - from.getTime();

  const listings = useQuery({
    queryKey: ["owner-listings", org?.id, ""],
    enabled: !!org,
    queryFn: () => api<{ items: ListingRow[] }>(`/owner/listings?organizationId=${org!.id}`),
  });
  const cal = useQuery({
    queryKey: ["calendar", org?.id, branchId, listingId, from.toISOString(), to.toISOString()],
    enabled: !!org,
    queryFn: () => {
      const p = new URLSearchParams({ organizationId: org!.id, from: from.toISOString(), to: to.toISOString() });
      if (branchId) p.set("branchId", branchId);
      if (listingId) p.set("listingId", listingId);
      return api<CalendarData>(`/owner/calendar?${p.toString()}`);
    },
  });
  const unblock = useMutation({
    mutationFn: (id: string) => api(`/owner/blocks/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar"] }),
  });

  const dtf = useMemo(() => new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }), []);
  const colLabel = (i: number) => {
    if (view === "day") return new Intl.DateTimeFormat("en-PK", { hour: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, i)));
    const d = new Date(`${addDays(start, i)}T00:00:00Z`);
    return new Intl.DateTimeFormat("en-PK", view === "week" ? { weekday: "short", day: "numeric", timeZone: "UTC" } : { day: "numeric", timeZone: "UTC" }).format(d);
  };
  const cols = view === "day" ? 24 : days;
  const title = new Intl.DateTimeFormat("en-PK", { timeZone: "UTC", ...(view === "month" ? { month: "long", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" }) }).format(new Date(`${start}T00:00:00Z`));
  const move = (dir: -1 | 1) => {
    if (view === "day") setAnchor(addDays(anchor, dir));
    else if (view === "week") setAnchor(addDays(anchor, dir * 7));
    else {
      const [y, m] = anchor.split("-").map(Number);
      setAnchor(new Date(Date.UTC(y!, m! - 1 + dir, 1)).toISOString().slice(0, 10));
    }
  };

  if (isPending) return <PageLoading label={t("common.loading")} />;
  if (!org) return null;
  const units = cal.data?.units ?? [];
  const byUnit = new Map<string, Alloc[]>();
  for (const a of cal.data?.allocations ?? []) byUnit.set(a.unitId, [...(byUnit.get(a.unitId) ?? []), a]);
  const unitName = (id: string) => {
    const u = units.find((x) => x.id === id);
    return u ? `${u.listing.titleEn} · ${u.assetTag}` : "";
  };
  const visibleListings = (listings.data?.items ?? []).filter((l) => !branchId || l.branchId === branchId);

  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("cal.title")}</WorkspaceHeading><p>{title}</p></div>
        <Button onClick={() => setBlocking((v) => !v)} aria-expanded={blocking}><CalendarX2 size={17} aria-hidden />{t("cal.block")}</Button>
      </header>

      {blocking && <BlockForm units={units} defaultDate={anchor} onDone={() => { setBlocking(false); qc.invalidateQueries({ queryKey: ["calendar"] }); }} />}

      <div className="flex flex-wrap items-center gap-2.5">
        <div role="group" aria-label={t("cal.title")} className="rs-tabs">
          {(["day", "week", "month"] as View[]).map((v) => <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}>{t(`cal.${v}` as MessageKey)}</button>)}
        </div>
        <div className="flex gap-1.5 sm:me-auto">
          <Button variant="ghost" size="icon" onClick={() => move(-1)} aria-label={t("cal.prev")}><ChevronLeft size={18} className="rtl:-scale-x-100" aria-hidden /></Button>
          <Button variant="ghost" onClick={() => setAnchor(todayPk())}>{t("cal.today")}</Button>
          <Button variant="ghost" size="icon" onClick={() => move(1)} aria-label={t("cal.next")}><ChevronRight size={18} className="rtl:-scale-x-100" aria-hidden /></Button>
        </div>
        {org.branches.length > 1 && (
          <select aria-label={t("inv.branch")} value={branchId} onChange={(e) => { setBranchId(e.target.value); setListingId(""); }} className="min-h-11 min-w-0 max-w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold sm:max-w-64">
            <option value="">{t("cal.allBranches")}</option>
            {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        <select aria-label={t("inv.title")} value={listingId} onChange={(e) => setListingId(e.target.value)} className="min-h-11 min-w-0 max-w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold sm:max-w-64">
          <option value="">{t("cal.allItems")}</option>
          {visibleListings.map((l) => <option key={l.id} value={l.id}>{l.titleEn}</option>)}
        </select>
      </div>

      <ul className="flex flex-wrap gap-3 text-xs" aria-label="Legend">
        {(Object.keys(STATE_STYLE) as State[]).map((s) => (
          <li key={s} className="flex items-center gap-1"><span className={`inline-block h-3 w-6 rounded ${STATE_STYLE[s]}`} />{t(`cal.state.${s}` as MessageKey)}</li>
        ))}
        <li className="text-muted">{t("cal.timesNote")}</li>
      </ul>

      {cal.isError && <Alert tone="error">{cal.error.message} <Button variant="ghost" onClick={() => cal.refetch()}>{t("common.retry")}</Button></Alert>}
      {cal.isPending && <PageLoading label={t("common.loading")} />}
      {cal.data && units.length === 0 && <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("cal.empty")}</p></Card>}

      {units.length > 0 && (
        <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface shadow-card md:block" aria-hidden="true">
          <div style={{ minWidth: view === "month" ? 900 : 700 }}>
            <div className="flex border-b border-line bg-canvas text-xs font-semibold text-muted">
              <div className="w-52 shrink-0 p-3">{t("cal.unit")}</div>
              <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                {Array.from({ length: cols }, (_, i) => <div key={i} className="truncate border-s border-line px-1 py-3 text-center">{view === "day" && i % 2 ? "" : colLabel(i)}</div>)}
              </div>
            </div>
            {units.map((u) => (
              <div key={u.id} className="flex border-b border-line last:border-0">
                <div className="w-52 shrink-0 truncate p-3 text-sm" title={`${u.listing.titleEn} · ${u.assetTag}`}>
                  <span className="block truncate font-semibold">{u.listing.titleEn}</span>
                  <span className="text-xs text-muted">{u.assetTag}</span>
                </div>
                <div className="relative min-h-14 flex-1">
                  <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                    {Array.from({ length: cols }, (_, i) => <div key={i} className="border-s border-line/60" />)}
                  </div>
                  {(byUnit.get(u.id) ?? []).map((a) => {
                    const s = Math.max(0, new Date(a.occupiedFrom).getTime() - from.getTime());
                    const e = Math.min(span, new Date(a.occupiedUntil).getTime() - from.getTime());
                    return (
                      <div key={a.id} title={`${t(`cal.state.${a.state}` as MessageKey)}: ${dtf.format(new Date(a.occupiedFrom))} – ${dtf.format(new Date(a.occupiedUntil))}${a.reason ? ` · ${a.reason}` : ""}`}
                        className={`absolute top-2 bottom-2 flex items-center overflow-hidden rounded-lg px-2 text-xs font-semibold whitespace-nowrap ${STATE_STYLE[a.state]}`}
                        style={{ insetInlineStart: `${(s / span) * 100}%`, width: `max(4px, ${((e - s) / span) * 100}%)` }}>
                        {t(`cal.state.${a.state}` as MessageKey)}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* The same entries as a list: readable on phones and by screen readers, and where blocks are removed. */}
      {cal.data && units.length > 0 && (
        <section aria-labelledby="entries" className="rs-panel">
          <h2 id="entries" className="font-bold">{t("cal.entries")}</h2>
          {cal.data.allocations.length === 0 ? <p className="text-muted">{t("cal.none")}</p> : (
            <ul className="mt-2 divide-y divide-line">
              {cal.data.allocations.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 text-sm">
                  <Pill className={STATE_STYLE[a.state]}>{t(`cal.state.${a.state}` as MessageKey)}</Pill>
                  <span className="min-w-40 flex-1 font-semibold">{unitName(a.unitId)}</span>
                  <span className="text-muted">{dtf.format(new Date(a.occupiedFrom))} – {dtf.format(new Date(a.occupiedUntil))}</span>
                  {a.reason && <span className="text-muted">· {a.reason}</span>}
                  {(a.state === "MAINTENANCE" || a.state === "BLOCKED") && (
                    <Button variant="ghost" disabled={unblock.isPending} onClick={() => { if (window.confirm(t("cal.removeConfirm"))) unblock.mutate(a.id); }}>{t("cal.remove")}</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {unblock.isError && <Alert tone="error">{unblock.error.message}</Alert>}
        </section>
      )}
    </div>
  );
}

type Conflict = { id: string; unitId: string; state: State; occupiedFrom: string; occupiedUntil: string };

function BlockForm({ units, defaultDate, onDone }: { units: Unit[]; defaultDate: string; onDone: () => void }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<"MAINTENANCE" | "BLOCKED">("MAINTENANCE");
  const [picked, setPicked] = useState<string[]>([]);
  const [fromV, setFromV] = useState(`${defaultDate}T09:00`);
  const [untilV, setUntilV] = useState(`${defaultDate}T18:00`);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<{ ok: boolean; conflicts: Conflict[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dtf = new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const unitName = (id: string) => {
    const u = units.find((x) => x.id === id);
    return u ? `${u.listing.titleEn} · ${u.assetTag}` : "";
  };

  const submit = useMutation({
    mutationFn: (dryRun: boolean) => {
      const from = localInputToUtc(fromV);
      const until = localInputToUtc(untilV);
      return api<{ ok?: boolean; conflicts?: Conflict[] }>("/owner/blocks", {
        method: "POST",
        body: JSON.stringify({ unitIds: picked, from: from.toISOString(), until: until.toISOString(), kind, reason: reason.trim() || undefined, dryRun }),
      });
    },
    onSuccess: (r, dryRun) => {
      if (dryRun) setResult({ ok: !!r.ok, conflicts: r.conflicts ?? [] });
      else onDone();
    },
    onError: (e) => {
      if (e instanceof ApiRequestError && e.status === 409) {
        const body = e.body as unknown as { conflicts?: Conflict[] } | null;
        setResult({ ok: false, conflicts: body?.conflicts ?? [] });
      } else setError((e as Error).message);
    },
  });

  const go = (dryRun: boolean) => {
    setError(null);
    if (!picked.length) return setError(t("cal.pickUnits"));
    if (localInputToUtc(untilV) <= localInputToUtc(fromV)) return setError(t("cal.badRange"));
    submit.mutate(dryRun);
  };
  const changed = () => setResult(null);

  return (
    <Card className="space-y-5">
      <h2 className="font-bold">{t("cal.blockTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold">{t("cal.kind")}
          <select className={`${inputStyles} mt-1.5 font-normal`} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); changed(); }}>
            <option value="MAINTENANCE">{t("cal.state.MAINTENANCE")}</option>
            <option value="BLOCKED">{t("cal.state.BLOCKED")}</option>
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">{t("cal.from")}
          <input type="datetime-local" className={`${inputStyles} mt-1.5 font-normal`} value={fromV} onChange={(e) => { setFromV(e.target.value); changed(); }} />
        </label>
        <label className="min-w-0 text-sm font-semibold">{t("cal.until")}
          <input type="datetime-local" className={`${inputStyles} mt-1.5 font-normal`} value={untilV} onChange={(e) => { setUntilV(e.target.value); changed(); }} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("cal.units")}</legend>
        <div className="grid max-h-64 gap-2 overflow-y-auto p-0.5 sm:grid-cols-2">
          {units.map((u) => (
            <label key={u.id} className="rs-choice text-sm">
              <input type="checkbox" checked={picked.includes(u.id)}
                onChange={(e) => { setPicked(e.target.checked ? [...picked, u.id] : picked.filter((x) => x !== u.id)); changed(); }} />
              <span className="truncate">{u.listing.titleEn} · {u.assetTag}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-semibold">{t("cal.reason")}
        <input className={`${inputStyles} mt-1.5 font-normal`} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="text-xs text-muted">{t("cal.timesNote")}</p>
      {error && <Alert tone="error">{error}</Alert>}
      {result && (result.ok ? <Alert tone="success">{t("cal.noConflicts")}</Alert> : (
        <Alert tone="pending">
          <p>{fmt(t("cal.conflicts"), { n: result.conflicts.length })}</p>
          <ul className="mt-1 list-inside list-disc">
            {result.conflicts.map((c) => <li key={c.id}>{t(`cal.state.${c.state}` as MessageKey)} · {unitName(c.unitId)} · {dtf.format(new Date(c.occupiedFrom))} – {dtf.format(new Date(c.occupiedUntil))}</li>)}
          </ul>
        </Alert>
      ))}
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => go(true)} disabled={submit.isPending}>{t("cal.check")}</Button>
        <Button onClick={() => go(false)} disabled={submit.isPending || !result?.ok}>{t("cal.save")}</Button>
      </div>
    </Card>
  );
}
