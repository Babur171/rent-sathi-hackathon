"use client";
import { ClipboardList as HeadingIcon, Download, HandCoins } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { BackLink } from "@/components/page-head";
import { Alert, Button, buttonStyles, Card, Field, PageLoading } from "@/components/ui";
import { api } from "@/lib/api";
import type { BookingView } from "@/lib/booking";
import { fmt, money, orderInvoiceUrl, pkTime, postIdem } from "@/lib/owner";
import { ChecklistForm, DisputePanel, InspectionActions, Inspections, type Custody } from "@/components/workspace/custody";
import { StatusBadge } from "@/components/workspace/status-badge";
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
} & Pick<BookingView, "paymentMethod" | "cash" | "invoiceNumber" | "payments">;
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
  if (!o) return <PageLoading label={t("common.loading")} />;

  const cashDue = o.cash?.dueAtPickup ?? 0;
  const cashBack = o.cash?.depositToReturn ?? 0;
  const paid = o.payments.some((p) => p.status === "SUCCEEDED");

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
      key.current = crypto.randomUUID();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      key.current = crypto.randomUUID();
      q.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rs-page space-y-5">
      <BackLink href="/owner/orders">{t("ord.back")}</BackLink>
      <header className="rs-page-head">
        <WorkspaceHeading icon={HeadingIcon} dir="ltr">{o.reference}</WorkspaceHeading>
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge status={o.status} prefix="bs" />
          {o.invoiceNumber && <a className={buttonStyles({ variant: "ghost" })} href={orderInvoiceUrl(o.id)} target="_blank" rel="noreferrer"><Download size={16} aria-hidden />{t("bk.invoice")}</a>}
        </div>
      </header>
      {err && <Alert tone="error">{err}</Alert>}
      {o.cancelReason && <Alert>{o.cancelReason}</Alert>}

      {cashDue > 0 && (
        <section className="flex items-center gap-4 rounded-2xl bg-pending-bg p-5 text-pending">
          <HandCoins size={28} className="shrink-0" aria-hidden />
          <div className="min-w-0"><h2 className="font-bold">{fmt(t("ord.cash.t"), { amount: money(cashDue) })}</h2>
            <p className="text-sm">{fmt(t("ord.cash.d"), { rent: money(o.money.total), deposit: money(o.money.deposit) })}</p></div>
        </section>
      )}
      {cashBack > 0 && (
        <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-pending-bg p-5 text-pending">
          <HandCoins size={28} className="shrink-0" aria-hidden />
          <div className="min-w-0 flex-1 basis-56"><h2 className="font-bold">{fmt(t("ord.cash.return"), { amount: money(cashBack) })}</h2>
            <p className="text-sm">{t("ord.cash.returnHint")}</p></div>
          <Button disabled={busy} onClick={() => act(() => postIdem<OrderDetail>(`/owner/orders/${id}/deposit-returned`, key.current))}>{t("ord.cash.returned")}</Button>
        </section>
      )}

      <div className="rs-split">
        <div>
          <Card className="space-y-4">
            <dl className="rs-facts">
              <div><dt>{t("ord.when")}</dt><dd>{pkTime(o.startAt)} → {pkTime(o.endAt)}</dd></div>
              <div><dt>{t("ord.renter")}</dt><dd>{o.renter.name}</dd></div>
              <div><dt>{t("ord.fulfillment")}</dt><dd>{t(`fm.${o.outbound}` as MessageKey)} {o.outboundSlot && `(${pkTime(o.outboundSlot.startsAt)})`} / {t(`fm.${o.returnMethod}` as MessageKey)} {o.returnSlot && `(${pkTime(o.returnSlot.startsAt)})`}</dd></div>
              {(o.outbound === "DELIVERY" || o.returnMethod === "COLLECTION") && (
                <div><dt>{t("ord.deliverTo")}</dt><dd>{o.deliveryAddress
                  ? <>{o.deliveryAddress.line}, {o.deliveryAddress.area}, {o.deliveryAddress.city} · {o.deliveryAddress.contactName} <bdi>{o.deliveryAddress.contactPhone}</bdi>{o.deliveryAddress.notes && ` · ${o.deliveryAddress.notes}`}</>
                  : t("ord.addressHidden")}</dd></div>
              )}
            </dl>
            <div>
              <h2 className="mb-2 font-bold">{t("ord.units")}</h2>
              <ul className="space-y-2">{o.lines.map((l) => (
                <li key={l.listingId} className="rounded-xl bg-canvas px-4 py-3">
                  <p className="font-semibold">{l.quantity} × {l.title}</p>
                  <p className="text-sm text-muted" dir="ltr">{o.custody.units.filter((u) => u.listingId === l.listingId).map((u) => `${u.assetTag} (${t(`cu.unitState.${u.state}` as MessageKey)})`).join(", ")}</p>
                </li>
              ))}</ul>
            </div>
          </Card>

          <VanTasks orderId={o.id} status={o.status} onChange={() => q.refetch()} />
          {o.custody.disputes.map((d) => <DisputePanel key={d.id} d={d} onDone={() => q.refetch()} />)}
          {o.status === "READY" && <ChecklistForm key="handover" orderId={o.id} mode="handover" cashDue={cashDue} units={o.custody.units} onDone={refresh} />}
          {o.status === "ACTIVE" && (
            <>
              <Alert tone="pending">{fmt(t("cu.unitsOut"), { n: o.custody.outstanding })}</Alert>
              <ChecklistForm key={`return-${o.custody.outstanding}`} orderId={o.id} mode="return" units={o.custody.units.filter((u) => u.state === "OUT")} onDone={refresh} />
            </>
          )}
          {o.status === "INSPECTION" && <InspectionActions orderId={o.id} c={o.custody} deposit={o.money.deposit} onDone={refresh} />}
          <Inspections c={o.custody} />

          {["CONFIRMED", "READY", "ACTIVE"].includes(o.status) && (
            <div className="flex flex-wrap gap-2.5">
              {o.status === "CONFIRMED" && <PrepChecklist orderId={o.id} onDone={(r) => act(async () => r as OrderDetail)} />}
              <NoShow orderId={o.id} onDone={() => q.refetch()} />
              {o.status !== "ACTIVE" && !cancelOpen && <Button variant="subtle" className="text-danger hover:bg-danger-bg" onClick={() => setCancelOpen(true)}>{t("ord.cancel")}</Button>}
            </div>
          )}

          {cancelOpen && (
            <Card className="space-y-4">
              <h2 className="font-bold">{t("ord.cancelTitle")}</h2>
              {preview.data && (preview.data.allowed ? <p>{paid ? fmt(t("ord.cancelNote"), { amount: money(preview.data.refundTotal) }) : t("ord.cancelNothing")}</p> : <Alert tone="error">{preview.data.reason}</Alert>)}
              <Field name="cancel-reason" label={t("ord.cancelReason")} minLength={5} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" disabled={busy || reason.trim().length < 5 || !preview.data?.allowed}
                  onClick={() => act(() => postIdem<OrderDetail>(`/owner/orders/${id}/cancel`, key.current, { reason: reason.trim() }))}>
                  {t(paid ? "ord.cancelConfirm" : "ord.cancel")}
                </Button>
                <Button variant="ghost" onClick={() => setCancelOpen(false)}>{t("ord.keep")}</Button>
              </div>
            </Card>
          )}
        </div>
        <aside>
          <Card>
            <h2 className="mb-1 font-bold">{t("ord.money")}</h2>
            <dl className="rs-facts">
              <div><dt>{t("bk.method")}</dt><dd>{t(`pm.${o.paymentMethod}`)}</dd></div>
              {o.money.discount > 0 && <div><dt>{t("price.discount")}</dt><dd><bdi>− {money(o.money.discount)}</bdi></dd></div>}
              <div><dt>{t("ord.total")}</dt><dd><bdi>{money(o.money.total)}</bdi></dd></div>
              <div><dt>{t("ord.deposit")}</dt><dd><bdi>{money(o.money.deposit)}</bdi></dd></div>
              {o.refunds.map((r) => <div key={r.id}><dt>{t("ord.refunds")} · {t(cashBack > 0 && r.purpose === "DEPOSIT" && r.status === "PENDING" ? "bk.cash.returning" : (`rf.${r.status}` as MessageKey))}</dt><dd><bdi>{money(r.amount)}</bdi></dd></div>)}
            </dl>
          </Card>
          <Card>
            <h2 className="mb-4 font-bold">{t("ord.history")}</h2>
            <ol className="rs-timeline text-sm">
              {o.timeline.map((e, i) => <li key={i}><span className="inline-block font-medium first-letter:uppercase">{e.type.replace(/_/g, " ")}</span><span className="text-muted">{pkTime(e.at)}</span></li>)}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}
