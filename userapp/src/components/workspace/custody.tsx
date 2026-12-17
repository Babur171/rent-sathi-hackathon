"use client";
import { useRef, useState } from "react";
import { API_URL, ApiRequestError } from "@/lib/api";
import { fmt, money, pkTime, postIdem, uploadFile } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "../i18n-provider";
import { Alert, Button, Card } from "../ui";

export type CustodyUnit = { unitId: string; assetTag: string; listingId: string; state: string; returnedAt: string | null; accessories: string[] };
export type Inspection = {
  id: string; unitId: string; stage: "PICKUP" | "RETURN"; condition: string; accessoriesExpected: number; accessoriesCounted: number;
  meterReading: string | null; notes: string | null; renterNote: string | null; at: string; evidenceIds: string[];
};
export type Dispute = {
  id: string; status: "OPEN" | "RESOLVED"; reason: string; unitIds: string[]; requestedAmount: number; heldAmount: number; excessAmount: number;
  responseDeadline: string; awardedAmount: number | null; resolution: string | null; decisionReason: string | null; evidenceIds: string[];
  responses: { role: string; message: string; accepts: boolean; at: string }[];
};
export type Custody = {
  handedOverAt: string | null; returnedAt: string | null; claimDeadline: string | null; outstanding: number;
  units: CustodyUnit[]; inspections: Inspection[]; disputes: Dispute[];
  extensions: { id: string; oldEnd: string; newEnd: string; amount: number; status: string }[];
};

const errText = (e: unknown) => (e instanceof ApiRequestError ? Object.values(e.body?.fieldErrors ?? {})[0]?.[0] ?? e.body?.message ?? e.message : String(e));
export const evidenceUrl = (id: string) => `${API_URL}/evidence/${id}`;

export function Photos({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id, i) => (
        <a key={id} href={evidenceUrl(id)} target="_blank" rel="noreferrer" aria-label={`Photo ${i + 1} of ${ids.length} (opens in a new tab)`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- private, cookie-authenticated image */}
          <img src={evidenceUrl(id)} alt="" className="size-20 rounded-md border border-line object-cover" />
        </a>
      ))}
    </div>
  );
}

type Row = { unitId: string; include: boolean; condition: string; accessoriesCounted: number; notes: string; evidenceIds: string[] };

/**
 * One form for pickup and return: a checklist row per tagged unit with at least one photo each.
 * For pickup every unit is required and the renter's code confirms it; returns may be partial.
 */
export function ChecklistForm({ orderId, mode, units, onDone }: { orderId: string; mode: "handover" | "return"; units: CustodyUnit[]; onDone: (v: unknown) => void }) {
  const { t } = useI18n();
  const key = useRef(crypto.randomUUID());
  const [code, setCode] = useState("");
  const [rows, setRows] = useState<Row[]>(() => units.map((u) => ({ unitId: u.unitId, include: mode === "handover", condition: "OK", accessoriesCounted: u.accessories.length, notes: "", evidenceIds: [] })));
  const [uploading, setUploading] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const addPhoto = async (i: number, f: File | undefined) => {
    if (!f) return;
    setUploading(rows[i]!.unitId);
    setErr(null);
    try {
      const e = await uploadFile<{ id: string }>(`/owner/orders/${orderId}/evidence`, f);
      set(i, { evidenceIds: [...rows[i]!.evidenceIds, e.id] });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setUploading(null);
    }
  };

  const chosen = rows.filter((r) => r.include);
  const ready = chosen.length > 0 && chosen.every((r) => r.evidenceIds.length > 0) && (mode === "return" || /^\d{6}$/.test(code));
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const units = chosen.map((r) => ({ unitId: r.unitId, condition: r.condition, accessoriesCounted: r.accessoriesCounted, evidenceIds: r.evidenceIds, ...(r.notes.trim() ? { notes: r.notes.trim() } : {}) }));
      onDone(await postIdem(`/owner/orders/${orderId}/${mode}`, key.current, mode === "handover" ? { code, units } : { units }));
    } catch (e) {
      setErr(errText(e));
      key.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  };

  const box = "min-h-11 rounded-md border border-line bg-surface px-2";
  return (
    <Card className="space-y-4">
      <h2 className="font-semibold">{t(mode === "handover" ? "cu.handoverTitle" : "cu.returnTitle")}</h2>
      <p className="text-sm text-muted">{t(mode === "handover" ? "cu.handoverHint" : "cu.returnHint")}</p>
      {rows.map((r, i) => {
        const u = units[i]!;
        return (
          <fieldset key={r.unitId} className={`space-y-2 rounded-md border p-3 ${r.include ? "border-primary" : "border-line"}`}>
            <legend className="px-1 text-sm font-medium">
              {mode === "return" ? (
                <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={r.include} onChange={(e) => set(i, { include: e.target.checked })} /><span dir="ltr">{u.assetTag}</span></label>
              ) : <span dir="ltr">{u.assetTag}</span>}
            </legend>
            {r.include && (
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-sm">
                  <span className="block font-medium">{t("cu.condition")}</span>
                  <select className={`${box} w-full`} value={r.condition} onChange={(e) => set(i, { condition: e.target.value })}>
                    {(mode === "handover" ? ["OK", "DAMAGED"] : ["OK", "DAMAGED", "MISSING"]).map((c) => <option key={c} value={c}>{t(`cu.cond.${c}` as MessageKey)}</option>)}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="block font-medium">{fmt(t("cu.accessoriesOf"), { n: u.accessories.length })}</span>
                  <input type="number" min={0} max={100} className={`${box} w-full`} value={r.accessoriesCounted} onChange={(e) => set(i, { accessoriesCounted: Math.max(0, Number(e.target.value) || 0) })} />
                  {u.accessories.length > 0 && <span className="text-xs text-muted">{u.accessories.join(", ")}</span>}
                </label>
                <label className="text-sm sm:col-span-1">
                  <span className="block font-medium">{t("cu.notes")}</span>
                  <input className={`${box} w-full`} maxLength={500} value={r.notes} onChange={(e) => set(i, { notes: e.target.value })} />
                </label>
                <div className="space-y-2 sm:col-span-3">
                  <Photos ids={r.evidenceIds} />
                  <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line px-3 text-sm">
                    {uploading === r.unitId ? t("common.loading") : t("cu.addPhoto")}
                    <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(e) => addPhoto(i, e.target.files?.[0])} />
                  </label>
                  {r.evidenceIds.length === 0 && <span className="ms-2 text-xs text-muted">{t("cu.photoNeeded")}</span>}
                </div>
              </div>
            )}
          </fieldset>
        );
      })}
      {mode === "handover" && (
        <label className="block max-w-xs text-sm">
          <span className="block font-medium">{t("cu.renterCode")}</span>
          <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} className={`${box} w-full font-mono tracking-widest`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          <span className="text-xs text-muted">{t("cu.renterCodeHint")}</span>
        </label>
      )}
      {err && <Alert tone="error">{err}</Alert>}
      <Button onClick={submit} disabled={!ready || busy}>{t(mode === "handover" ? "cu.handoverSubmit" : "cu.returnSubmit")}</Button>
    </Card>
  );
}

export function Inspections({ c }: { c: Custody }) {
  const { t } = useI18n();
  if (!c.inspections.length) return null;
  const tag = (id: string) => c.units.find((u) => u.unitId === id)?.assetTag ?? "";
  return (
    <Card className="space-y-2">
      <h2 className="font-semibold">{t("cu.checklists")}</h2>
      {c.inspections.map((i) => (
        <div key={i.id} className="space-y-1 rounded-md border border-line p-3 text-sm">
          <p className="font-medium">{t(`cu.stage.${i.stage}` as MessageKey)} · <span dir="ltr">{tag(i.unitId)}</span> · {t(`cu.cond.${i.condition}` as MessageKey)} <span className="font-normal text-muted">{pkTime(i.at)}</span></p>
          <p>{fmt(t("cu.accessoriesCount"), { n: i.accessoriesCounted, of: i.accessoriesExpected })}</p>
          {i.notes && <p className="text-muted">{i.notes}</p>}
          {i.renterNote && <p className="text-pending"><span className="font-medium">{t("cu.renterNote")}:</span> {i.renterNote}</p>}
          <Photos ids={i.evidenceIds} />
        </div>
      ))}
    </Card>
  );
}

/** INSPECTION: release the deposit, or raise an evidence-backed claim (the owner never decides it). */
export function InspectionActions({ orderId, c, deposit, onDone }: { orderId: string; c: Custody; deposit: number; onDone: (v: unknown) => void }) {
  const { t } = useI18n();
  const key = useRef(crypto.randomUUID());
  const [claiming, setClaiming] = useState(false);
  const [unitIds, setUnitIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (path: string, body: object = {}) => {
    setBusy(true);
    setErr(null);
    try {
      onDone(await postIdem(`/owner/orders/${orderId}/${path}`, key.current, body));
    } catch (e) {
      setErr(errText(e));
      key.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  };
  const paisa = Math.round(Number(amount) * 100);

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t("cu.inspectTitle")}</h2>
      {c.claimDeadline && <p className="text-sm text-muted">{fmt(t("cu.claimUntil"), { when: pkTime(c.claimDeadline) })}</p>}
      {!claiming ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => run("inspection/clear")} disabled={busy}>{fmt(t("cu.clear"), { amount: money(deposit) })}</Button>
          <Button variant="ghost" onClick={() => setClaiming(true)}>{t("cu.claim")}</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">{t("cu.claimUnits")}</legend>
            {c.units.map((u) => (
              <label key={u.unitId} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-5" checked={unitIds.includes(u.unitId)} onChange={(e) => setUnitIds(e.target.checked ? [...unitIds, u.unitId] : unitIds.filter((x) => x !== u.unitId))} />
                <span dir="ltr">{u.assetTag}</span>
              </label>
            ))}
          </fieldset>
          <label className="block max-w-xs text-sm">
            <span className="block font-medium">{t("cu.claimAmount")}</span>
            <input type="number" min={1} className="min-h-11 w-full rounded-md border border-line bg-surface px-2" value={amount} onChange={(e) => setAmount(e.target.value)} />
            {paisa > deposit && <span className="text-xs text-pending">{fmt(t("cu.claimExcess"), { amount: money(deposit) })}</span>}
          </label>
          <label className="block text-sm">
            <span className="block font-medium">{t("cu.claimReason")}</span>
            <textarea className="w-full rounded-md border border-line bg-surface p-2" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <p className="text-xs text-muted">{t("cu.claimNote")}</p>
          <div className="flex gap-2">
            <Button disabled={busy || !unitIds.length || !(paisa > 0) || reason.trim().length < 10} onClick={() => run("claim", { unitIds, amount: paisa, reason: reason.trim() })}>{t("cu.claimSubmit")}</Button>
            <Button variant="ghost" onClick={() => setClaiming(false)}>{t("ord.keep")}</Button>
          </div>
        </div>
      )}
      {err && <Alert tone="error">{err}</Alert>}
    </Card>
  );
}

export function DisputePanel({ d, onDone }: { d: Dispute; onDone: () => void }) {
  const { t } = useI18n();
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    setErr(null);
    try {
      await postIdem(`/owner/disputes/${d.id}/responses`, crypto.randomUUID(), { message: msg.trim() });
      setMsg("");
      onDone();
    } catch (e) {
      setErr(errText(e));
    }
  };
  return (
    <Card className="space-y-2">
      <h2 className="font-semibold">{t("cu.claimTitle")}</h2>
      <p>{d.reason}</p>
      <p className="text-sm">{fmt(t("cu.claimAmounts"), { req: money(d.requestedAmount), held: money(d.heldAmount) })}{d.excessAmount > 0 && ` · ${fmt(t("cu.claimExcessRecorded"), { amount: money(d.excessAmount) })}`}</p>
      <Photos ids={d.evidenceIds} />
      {d.responses.map((r, i) => <p key={i} className="text-sm"><span className="font-medium">{r.role}:</span> {r.message} <span className="text-muted">{pkTime(r.at)}</span></p>)}
      {d.status === "RESOLVED" ? (
        <Alert tone="success">{fmt(t("cu.claimDecided"), { award: money(d.awardedAmount ?? 0) })} {d.decisionReason}</Alert>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted">{fmt(t("cu.claimWaiting"), { when: pkTime(d.responseDeadline) })}</p>
          <textarea className="w-full rounded-md border border-line bg-surface p-2" rows={2} maxLength={1000} value={msg} onChange={(e) => setMsg(e.target.value)} />
          <Button onClick={send} disabled={!msg.trim()}>{t("cu.reply")}</Button>
        </div>
      )}
      {err && <Alert tone="error">{err}</Alert>}
    </Card>
  );
}
