"use client";
import { ClipboardList as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { BOOKING_STYLE, fmt, money, pkTime, postIdem } from "@/lib/owner";
import { ChecklistForm, DisputePanel, InspectionActions, Inspections, type Custody } from "@/components/workspace/custody";
import { NoShow, PrepChecklist, VanTasks } from "@/components/workspace/van";
import type { MessageKey } from "@/i18n/messages";

type OrderDetail = {
  id: string; reference: string; status: string; startAt: string; endAt: string; version: number;
  outbound: string; returnMethod: string;
  outboundSlot: { startsAt: string; endsAt: string } | null; returnSlot: { startsAt: string; endsAt: string } | null;
  lines: { listingId: string; title: string; quantity: number; rent: number; deposit: number }[];
  money: { rent: number; discount: number; deliveryFee: number; collectionFee: number; deposit: number; total: number; totalDue: number };
  renter: { name: string };
  deliveryAddress: { line: string; area: string; city: string; contactName: string; contactPhone: string; notes?: string } | null;
  timeline: { type: string; at: string }[];
  refunds: { id: string; purpose: string; amount: number; status: string }[];
  units: { assetTag: string; listingId: string; state: string }[];
  cancelReason: string | null; cancelledByRole: string | null;
  custody: Custody;
};
type Preview = { allowed: boolean; reason: string | null; refundTotal: number };

export default function OrderPage() {
  return <Order />;
}

function Order() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());

  const q = useQuery({ queryKey: ["order", id], queryFn: () => api<OrderDetail>(`/owner/orders/${id}`) });
  const preview = useQuery({ queryKey: ["order-preview", id], enabled: cancelOpen, queryFn: () => api<Preview>(`/owner/orders/${id}/cancel-preview`) });
  if (q.isError) return <Alert tone="error">{q.error.message}</Alert>;
  const o = q.data;
  if (!o) return <p className="text-muted">{t("common.loading")}</p>;

  const refresh = () => {
    q.refetch();
    qc.invalidateQueries({ queryKey: ["orders"] });
  };

  const act = async (fn: () => Promise<OrderDetail>) => {
    setBusy(true);
    setErr(null);
    try {
      qc.setQueryData(["order", id], { ...o, ...(await fn()) });
      qc.invalidateQueries({ queryKey: ["orders"] });
      setCancelOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      key.current = crypto.randomUUID();
      q.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rs-owner-order-page space-y-5">
      <Link href="/owner/orders" className="text-sm text-primary underline">← {t("ord.back")}</Link>
      <header className="rs-owner-order-head">
        <WorkspaceHeading icon={HeadingIcon} dir="ltr">{o.reference}</WorkspaceHeading>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${BOOKING_STYLE[o.status] ?? ""}`}>{t(`bs.${o.status}` as MessageKey)}</span>
      </header>
      {err && <Alert tone="error">{err}</Alert>}
      {o.cancelReason && <Alert>{o.cancelReason}</Alert>}

      <div className="rs-owner-order-layout"><div className="rs-owner-order-main">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2 text-sm">
          <p><span className="font-medium">{t("ord.when")}:</span> {pkTime(o.startAt)} → {pkTime(o.endAt)}</p>
          <p><span className="font-medium">{t("ord.renter")}:</span> {o.renter.name}</p>
          <p><span className="font-medium">{t("ord.fulfillment")}:</span> {t(`fm.${o.outbound}` as MessageKey)} {o.outboundSlot && `(${pkTime(o.outboundSlot.startsAt)})`} / {t(`fm.${o.returnMethod}` as MessageKey)} {o.returnSlot && `(${pkTime(o.returnSlot.startsAt)})`}</p>
          {(o.outbound === "DELIVERY" || o.returnMethod === "COLLECTION") && (
            o.deliveryAddress
              ? <p><span className="font-medium">{t("ord.deliverTo")}:</span> {o.deliveryAddress.line}, {o.deliveryAddress.area}, {o.deliveryAddress.city} · {o.deliveryAddress.contactName} <span dir="ltr">{o.deliveryAddress.contactPhone}</span>{o.deliveryAddress.notes && ` · ${o.deliveryAddress.notes}`}</p>
              : <p className="text-muted">{t("ord.addressHidden")}</p>
          )}
        </Card>
        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold">{t("ord.units")}</h2>
          <ul>{o.lines.map((l) => (
            <li key={l.listingId}>
              {l.quantity} × {l.title}
              <span className="ms-2 text-muted" dir="ltr">{o.custody.units.filter((u) => u.listingId === l.listingId).map((u) => `${u.assetTag} (${t(`cu.unitState.${u.state}` as MessageKey)})`).join(", ")}</span>
            </li>
          ))}</ul>
        </Card>
      </div>

      <VanTasks orderId={o.id} status={o.status} onChange={() => q.refetch()} />
      {o.custody.disputes.map((d) => <DisputePanel key={d.id} d={d} onDone={() => q.refetch()} />)}
      {o.status === "READY" && <ChecklistForm key="handover" orderId={o.id} mode="handover" units={o.custody.units} onDone={refresh} />}
      {o.status === "ACTIVE" && (
        <>
          <p className="text-sm text-pending">{fmt(t("cu.unitsOut"), { n: o.custody.outstanding })}</p>
          <ChecklistForm key={`return-${o.custody.outstanding}`} orderId={o.id} mode="return" units={o.custody.units.filter((u) => u.state === "OUT")} onDone={refresh} />
        </>
      )}
      {o.status === "INSPECTION" && <InspectionActions orderId={o.id} c={o.custody} deposit={o.money.deposit} onDone={refresh} />}
      <Inspections c={o.custody} />

      <div className="flex flex-wrap gap-2">
        {o.status === "CONFIRMED" && <PrepChecklist orderId={o.id} onDone={(r) => act(async () => r as OrderDetail)} />}
        {["CONFIRMED", "READY"].includes(o.status) && !cancelOpen && <Button variant="ghost" onClick={() => setCancelOpen(true)}>{t("ord.cancel")}</Button>}
        {["CONFIRMED", "READY", "ACTIVE"].includes(o.status) && <NoShow orderId={o.id} onDone={() => q.refetch()} />}
      </div>

      {cancelOpen && (
        <Card className="space-y-3">
          <h2 className="font-semibold">{t("ord.cancelTitle")}</h2>
          {preview.data && (preview.data.allowed ? <p>{fmt(t("ord.cancelNote"), { amount: money(preview.data.refundTotal) })}</p> : <Alert tone="error">{preview.data.reason}</Alert>)}
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("ord.cancelReason")}</span>
            <input className="min-h-11 w-full rounded-md border border-line bg-surface px-3" minLength={5} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <Button className="bg-danger hover:bg-danger" disabled={busy || reason.trim().length < 5 || !preview.data?.allowed}
              onClick={() => act(() => postIdem<OrderDetail>(`/owner/orders/${id}/cancel`, key.current, { reason: reason.trim() }))}>
              {t("ord.cancelConfirm")}
            </Button>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>{t("ord.keep")}</Button>
          </div>
        </Card>
      )}
      </div><aside className="rs-owner-order-aside">
      <Card className="rs-owner-order-money space-y-1 text-sm">
        <h2 className="font-semibold">{t("ord.money")}</h2>
        <p>{t("ord.total")}: <span dir="ltr">{money(o.money.total)}</span>{o.money.discount > 0 && ` (− ${money(o.money.discount)})`}</p>
        <p>{t("ord.deposit")}: <span dir="ltr">{money(o.money.deposit)}</span></p>
        {o.refunds.length > 0 && <p>{t("ord.refunds")}: {o.refunds.map((r) => `${money(r.amount)} ${t(`rf.${r.status}` as MessageKey)}`).join(" · ")}</p>}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">{t("ord.history")}</h2>
        <ol className="space-y-1 text-sm">
          {o.timeline.map((e, i) => <li key={i} className="flex justify-between gap-3"><span>{e.type.replace(/_/g, " ")}</span><span className="text-muted">{pkTime(e.at)}</span></li>)}
        </ol>
      </Card>
      </aside></div>
    </div>
  );
}
