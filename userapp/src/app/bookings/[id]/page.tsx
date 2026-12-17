"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Download, HandCoins, MapPin, Phone } from "lucide-react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/lib/api";
import { countdown, invoiceUrl, newKey, postIdem, statusKey, STATUS_TONE, type BookingView, type PaymentSession } from "@/lib/booking";
import { fmt, money, pkDateTime } from "@/lib/format";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { BackLink } from "@/components/page-head";
import { Alert, Button, buttonStyles, Card, Field, PageLoading, Pill } from "@/components/ui";
import { Row } from "@/components/availability";
import { Checklists, Disputes, Extend, PickupCode } from "@/components/custody";
import { Van } from "@/components/van";

type Preview = { allowed: boolean; reason: string | null; refundTotal: number; refunds: { purpose: string; amount: number }[] };

export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const router = useRouter();
  const justConfirmed = useSearchParams().get("confirmed") === "1";
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const cancelKey = useRef(newKey());
  const payKey = useRef(newKey());
  const cashKey = useRef(newKey());

  const q = useQuery({
    queryKey: ["booking", id],
    queryFn: () => api<BookingView>(`/bookings/${id}`),
    retry: (n, e) => !(e instanceof ApiRequestError && e.status === 404) && n < 2,
  });
  const preview = useQuery({
    queryKey: ["cancel-preview", id],
    enabled: cancelOpen,
    queryFn: () => api<Preview>(`/bookings/${id}/cancel-preview`),
  });
  const b = q.data;
  useEffect(() => {
    if (b?.status !== "HELD") return;
    const x = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(x);
  }, [b?.status]);

  if (q.isError) return <Alert tone="error">{t("bk.notFound")}</Alert>;
  if (!b) return <PageLoading label={t("common.loading")} />;

  const left = countdown(b.holdExpiresAt, now);
  const canCancel = ["HELD", "CONFIRMED", "READY"].includes(b.status);
  const paid = b.payments.some((p) => p.status === "SUCCEEDED");

  const pay = async () => {
    setBusy(true);
    try {
      const s = await postIdem<PaymentSession>(`/bookings/${b.id}/payment`, payKey.current);
      const u = new URL(s.checkoutUrl);
      router.push(`${u.pathname}${u.search}`);
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : t("search.error") });
      payKey.current = newKey();
      setBusy(false);
      q.refetch();
    }
  };

  const payOnPickup = async () => {
    setBusy(true);
    setMsg(null);
    try {
      qc.setQueryData(["booking", id], await postIdem<BookingView>(`/bookings/${b.id}/pay-on-pickup`, cashKey.current));
      qc.invalidateQueries({ queryKey: ["bookings"] });
      router.replace(`/bookings/${b.id}?confirmed=1`);
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : t("search.error") });
      cashKey.current = newKey();
      q.refetch();
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const next = await postIdem<BookingView>(`/bookings/${b.id}/cancel`, cancelKey.current, reason.trim() ? { reason: reason.trim() } : {});
      qc.setQueryData(["booking", id], next);
      qc.invalidateQueries({ queryKey: ["bookings"] });
      setCancelOpen(false);
      setMsg({ tone: "success", text: t("bk.cancelled") });
    } catch (e) {
      setMsg({ tone: "error", text: e instanceof Error ? e.message : t("search.error") });
      cancelKey.current = newKey();
      q.refetch();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <BackLink href="/bookings">{t("bk.title")}</BackLink>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="rs-title"><bdi>{b.reference}</bdi></h1>
        <Pill className={`px-3.5 py-1.5 text-sm ${STATUS_TONE[b.status]}`}>{t(statusKey(b.status))}</Pill>
      </header>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {justConfirmed && b.invoiceNumber && canCancel && (
        <section role="status" className="flex flex-wrap items-center gap-4 rounded-3xl bg-success-bg p-5 text-success sm:p-6">
          <CircleCheck size={34} className="shrink-0" aria-hidden />
          <div className="min-w-0 flex-1 basis-56">
            <h2 className="text-lg font-bold">{t("bk.confirmed.t")}</h2>
            <p>{t("bk.confirmed.d")}</p>
          </div>
          <a className={buttonStyles({ variant: "ghost" })} href={invoiceUrl(b.id)} target="_blank" rel="noreferrer"><Download size={16} aria-hidden />{t("bk.invoice")}</a>
        </section>
      )}

      {b.status === "HELD" && left && (
        <Alert tone="pending">
          <p className="font-semibold tabular-nums">{left.ms > 0 ? fmt(t("pay.holdLeft"), { time: left.label }) : t("pay.holdGone")}</p>
          {left.ms > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={pay} disabled={busy}>{t("bk.payNow")}</Button>
              {b.outbound === "PICKUP" && <Button variant="ghost" onClick={payOnPickup} disabled={busy}>{t("bk.payOnPickup")}</Button>}
            </div>
          )}
        </Alert>
      )}

      <Progress status={b.status} />

      {b.cash && b.cash.dueAtPickup > 0 && (
        <CashNote title={fmt(t("bk.cash.t"), { amount: money(b.cash.dueAtPickup) })}
          text={fmt(t("bk.cash.d"), { rent: money(b.money.total), deposit: money(b.money.deposit) })} />
      )}
      {b.cash && b.cash.depositToReturn > 0 && <CashNote title={fmt(t("bk.cash.back"), { amount: money(b.cash.depositToReturn) })} />}

      {b.custody.handoverCode && <PickupCode code={b.custody.handoverCode} />}
      <Disputes b={b} />

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="grid min-w-0 gap-5">
          <Card className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <When label={t("bk.start")} at={b.startAt} />
              <When label={t("bk.end")} at={b.endAt} />
            </div>
            <div>
              <h2 className="mb-2 font-bold">{t("bk.items")}</h2>
              <ul className="space-y-1">{b.lines.map((l) => <li key={l.listingId}>{l.quantity} × {l.title}</li>)}</ul>
            </div>
            {(b.outboundSlot || b.returnSlot) && (
              <div className="text-sm">
                <h3 className="mb-1 font-bold">{t("bk.van")}</h3>
                {b.outboundSlot && <p>{t("co.outSlot")}: {pkDateTime(b.outboundSlot.startsAt)}</p>}
                {b.returnSlot && <p>{t("co.retSlot")}: {pkDateTime(b.returnSlot.startsAt)}</p>}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div>
              <h2 className="text-sm font-medium text-muted">{t("bk.supplier")}</h2>
              <p className="text-lg font-bold">{b.supplier.name}</p>
            </div>
            {b.supplier.addressLine ? (
              <>
                <p><span className="font-semibold">{t("bk.pickupAt")}:</span> {b.supplier.branchName}, {b.supplier.addressLine}, {b.supplier.area}, {b.supplier.city}</p>
                <div className="flex flex-wrap gap-2">
                  {b.supplier.phone && <a className={buttonStyles({ variant: "ghost" })} href={`tel:${b.supplier.phone}`}><Phone size={16} aria-hidden /><bdi>{b.supplier.phone}</bdi></a>}
                  {b.supplier.latitude !== undefined && (
                    <a className={buttonStyles({ variant: "ghost" })} target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.supplier.latitude}&mlon=${b.supplier.longitude}#map=17/${b.supplier.latitude}/${b.supplier.longitude}`}><MapPin size={16} aria-hidden />{t("bk.map")}</a>
                  )}
                </div>
              </>
            ) : <p className="text-muted">{b.supplier.area}, {b.supplier.city}. {t("bk.pickupHidden")}</p>}
            {b.deliveryAddress && (
              <p className="border-t border-line pt-3"><span className="font-semibold">{t("bk.deliverTo")}:</span> {b.deliveryAddress.line}, {b.deliveryAddress.area}, {b.deliveryAddress.city} · {b.deliveryAddress.contactName} <bdi>{b.deliveryAddress.contactPhone}</bdi></p>
            )}
          </Card>

          <Van b={b} />
          <Checklists b={b} />
          <Extend b={b} />
        </div>

        <aside className="grid min-w-0 gap-5">
          <Card className="space-y-4">
            <h2 className="font-bold">{t("co.summary")}</h2>
            <dl className="space-y-2 text-sm">
              {b.lines.map((l) => <Row key={l.listingId} label={`${l.quantity} × ${l.title}`} value={money(l.rent)} />)}
              {b.money.discount > 0 && <Row label={t("price.discount")} value={`− ${money(b.money.discount)}`} />}
              {b.money.deliveryFee > 0 && <Row label={t("co.deliveryFee")} value={money(b.money.deliveryFee)} />}
              {b.money.collectionFee > 0 && <Row label={t("co.collectionFee")} value={money(b.money.collectionFee)} />}
              <Row label={t("price.deposit")} value={money(b.money.deposit)} />
              <Row strong label={t("bk.total")} value={money(b.money.totalDue)} />
            </dl>
            {b.payments.length > 0 && (
              <MoneyList title={t("bk.payments")} note={t(`pm.${b.paymentMethod}`)} rows={b.payments.map((p) => ({
                label: t(`bk.purpose.${p.purpose}`), amount: p.amount,
                state: p.method === "CASH" && p.status === "PENDING" ? t("bk.cash.due") : t(`bk.pstatus.${p.status}`),
              }))} />
            )}
            {b.refunds.length > 0 && (
              <MoneyList title={t("bk.refunds")} rows={b.refunds.map((r) => ({
                label: t(`bk.purpose.${r.purpose}`), amount: r.amount,
                state: b.cash && b.cash.depositToReturn > 0 && r.purpose === "DEPOSIT" && r.status === "PENDING" ? t("bk.cash.returning") : t(`bk.rstatus.${r.status}`),
              }))} />
            )}
            <div className="grid gap-2">
              {b.invoiceNumber && <a className={buttonStyles({ variant: "ghost" })} href={invoiceUrl(b.id)} target="_blank" rel="noreferrer"><Download size={16} aria-hidden />{t("bk.invoice")}</a>}
              {paid && <Button asChild variant="ghost"><Link href={`/bookings/${b.id}/receipt`}>{t("bk.receipt")}</Link></Button>}
              {canCancel && !cancelOpen && <Button variant="subtle" className="text-danger hover:bg-danger-bg" onClick={() => setCancelOpen(true)}>{t("bk.cancel")}</Button>}
            </div>
          </Card>

          {cancelOpen && (
            <Card className="space-y-4">
              <h2 className="font-bold">{t("bk.cancelTitle")}</h2>
              {preview.data ? (
                preview.data.allowed ? <p>{paid ? fmt(t("bk.cancelRefund"), { amount: money(preview.data.refundTotal) }) : t("bk.cancelNothing")}</p> : <Alert tone="error">{preview.data.reason}</Alert>
              ) : <p className="text-muted">{t("common.loading")}</p>}
              <Field name="cancel-reason" label={t("bk.cancelReason")} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button variant="danger" onClick={cancel} disabled={busy || !preview.data?.allowed}>{t("bk.cancelConfirm")}</Button>
                <Button variant="ghost" onClick={() => setCancelOpen(false)}>{t("bk.keep")}</Button>
              </div>
            </Card>
          )}

          <Card>
            <h2 className="mb-4 font-bold">{t("bk.timeline")}</h2>
            <ol className="rs-timeline text-sm">
              {b.timeline.map((e, i) => (
                <li key={i}>
                  <span className="font-medium">{t(`bk.ev.${e.type}` as MessageKey) ?? e.type}</span>
                  <span className="text-muted">{pkDateTime(e.at)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}

const STEPS = ["CONFIRMED", "READY", "ACTIVE", "INSPECTION", "COMPLETED"] as const;

/** Where the rental is now. Hidden before payment and after a cancellation. */
function Progress({ status }: { status: BookingView["status"] }) {
  const { t } = useI18n();
  const at = STEPS.indexOf((status === "DISPUTED" || status === "SETTLING" ? "INSPECTION" : status) as (typeof STEPS)[number]);
  if (at < 0) return null;
  return (
    <ol aria-label={t("bk.progress")} className="rs-panel grid grid-cols-5">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === at ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center text-xs font-semibold sm:text-sm">
          {i > 0 && <span aria-hidden className={`absolute end-[calc(50%+1.25rem)] top-4 h-0.5 w-[calc(100%-2.5rem)] -translate-y-1/2 rounded-full ${i <= at ? "bg-primary" : "bg-line"}`} />}
          <span aria-hidden className={`relative grid size-8 place-items-center rounded-full ${i <= at ? "bg-primary text-primary-fg" : "border-2 border-line bg-surface text-muted"}`}>
            {i < at || status === "COMPLETED" ? <Check size={16} /> : i + 1}
          </span>
          <span className={i <= at ? "" : "font-medium text-muted"}>{t(`bk.step.${step}`)}</span>
        </li>
      ))}
    </ol>
  );
}

function CashNote({ title, text }: { title: string; text?: string }) {
  return (
    <section className="flex items-center gap-4 rounded-2xl bg-pending-bg p-4 text-pending sm:p-5">
      <HandCoins size={28} className="shrink-0" aria-hidden />
      <div className="min-w-0"><h2 className="font-bold">{title}</h2>{text && <p className="mt-0.5 text-sm">{text}</p>}</div>
    </section>
  );
}

const When = ({ label, at }: { label: string; at: string }) => (
  <div className="rounded-xl bg-canvas p-4"><p className="text-sm text-muted">{label}</p><p className="mt-0.5 font-bold">{pkDateTime(at)}</p></div>
);

function MoneyList({ title, note, rows }: { title: string; note?: string; rows: { label: string; amount: number; state: string }[] }) {
  return (
    <div className="border-t border-line pt-4 text-sm">
      <h3 className="mb-2 flex justify-between gap-3 font-bold">{title}{note && <span className="font-medium text-muted">{note}</span>}</h3>
      <ul className="space-y-1.5">
        {rows.map((r, i) => <li key={i} className="flex justify-between gap-3"><span className="text-muted">{r.label} · {r.state}</span><bdi className="font-semibold">{money(r.amount)}</bdi></li>)}
      </ul>
    </div>
  );
}
