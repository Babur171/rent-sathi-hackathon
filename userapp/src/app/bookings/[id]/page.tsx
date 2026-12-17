"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/lib/api";
import { countdown, newKey, postIdem, statusKey, STATUS_TONE, type BookingView, type PaymentSession } from "@/lib/booking";
import { fmt, money, pkDateTime } from "@/lib/format";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { Row } from "@/components/availability";
import { Checklists, Disputes, Extend, PickupCode } from "@/components/custody";
import { Van } from "@/components/van";

type Preview = { allowed: boolean; reason: string | null; refundTotal: number; refunds: { purpose: string; amount: number }[] };

export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const router = useRouter();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const cancelKey = useRef(newKey());
  const payKey = useRef(newKey());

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
  if (!b) return <p className="text-muted">{t("common.loading")}</p>;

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
    <div className="rs-booking-page space-y-5">
      <Link href="/bookings" className="mb-2 inline-flex min-h-11 items-center text-sm text-primary underline">← {t("bk.title")}</Link>
      <div className="rs-booking-head">
        <div><span className="rs-booking-eyebrow">RentSathi / {t("bk.title")}</span><h1 className="rs-title" dir="ltr">{b.reference}</h1></div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_TONE[b.status]}`}>{t(statusKey(b.status))}</span>
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

      {b.status === "HELD" && left && (
        <Alert tone="pending">
          <p>{left.ms > 0 ? fmt(t("pay.holdLeft"), { time: left.label }) : t("pay.holdGone")}</p>
          {left.ms > 0 && <Button className="mt-2" onClick={pay} disabled={busy}>{t("bk.payNow")}</Button>}
        </Alert>
      )}

      {b.custody.handoverCode && <PickupCode code={b.custody.handoverCode} />}
      <Disputes b={b} />

      <div className="rs-booking-layout">
      <div className="rs-booking-main">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold">{t("bk.when")}</h2>
          <p>{pkDateTime(b.startAt)} → {pkDateTime(b.endAt)}</p>
          <ul className="text-muted">{b.lines.map((l) => <li key={l.listingId}>{l.quantity} × {l.title}</li>)}</ul>
          {(b.outboundSlot || b.returnSlot) && (
            <div>
              <h3 className="mt-2 font-medium">{t("bk.van")}</h3>
              {b.outboundSlot && <p>{t("co.outSlot")}: {pkDateTime(b.outboundSlot.startsAt)}</p>}
              {b.returnSlot && <p>{t("co.retSlot")}: {pkDateTime(b.returnSlot.startsAt)}</p>}
            </div>
          )}
        </Card>

        <Card className="space-y-2 text-sm">
          <h2 className="font-semibold">{t("bk.supplier")}</h2>
          <p>{b.supplier.name}</p>
          {b.supplier.addressLine ? (
            <>
              <p><span className="font-medium">{t("bk.pickupAt")}:</span> {b.supplier.branchName}, {b.supplier.addressLine}, {b.supplier.area}, {b.supplier.city}</p>
              {b.supplier.phone && <p dir="ltr"><a className="text-primary underline" href={`tel:${b.supplier.phone}`}>{b.supplier.phone}</a></p>}
              {b.supplier.latitude !== undefined && (
                <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.supplier.latitude}&mlon=${b.supplier.longitude}#map=17/${b.supplier.latitude}/${b.supplier.longitude}`}>Map</a>
              )}
            </>
          ) : <p className="text-muted">{b.supplier.area}, {b.supplier.city}. {t("bk.pickupHidden")}</p>}
          {b.deliveryAddress && (
            <p><span className="font-medium">{t("bk.deliverTo")}:</span> {b.deliveryAddress.line}, {b.deliveryAddress.area}, {b.deliveryAddress.city} · {b.deliveryAddress.contactName} <span dir="ltr">{b.deliveryAddress.contactPhone}</span></p>
          )}
        </Card>
      </div>

      <Van b={b} />
      <Checklists b={b} />
      <Extend b={b} />
      </div>

      <aside className="rs-booking-aside">
      <Card className="rs-booking-summary space-y-2">
        <h2 className="font-semibold">{t("co.summary")}</h2>
        <dl className="space-y-1 text-sm">
          {b.lines.map((l) => <Row key={l.listingId} label={`${l.quantity} × ${l.title}`} value={money(l.rent)} />)}
          {b.money.discount > 0 && <Row label={t("price.discount")} value={`− ${money(b.money.discount)}`} />}
          {b.money.deliveryFee > 0 && <Row label={t("co.deliveryFee")} value={money(b.money.deliveryFee)} />}
          {b.money.collectionFee > 0 && <Row label={t("co.collectionFee")} value={money(b.money.collectionFee)} />}
          <Row label={t("price.deposit")} value={money(b.money.deposit)} />
          <Row strong label={t("co.totalDue")} value={money(b.money.totalDue)} />
        </dl>
        {b.payments.length > 0 && (
          <div className="pt-2 text-sm">
            <h3 className="font-medium">{t("bk.payments")}</h3>
            {b.payments.map((p, i) => <p key={i}>{t(`bk.purpose.${p.purpose}` as MessageKey)}: <span dir="ltr">{money(p.amount)}</span> · {t(`bk.pstatus.${p.status}` as MessageKey)}</p>)}
          </div>
        )}
        {b.refunds.length > 0 && (
          <div className="pt-2 text-sm">
            <h3 className="font-medium">{t("bk.refunds")}</h3>
            {b.refunds.map((r) => <p key={r.id}>{t(`bk.purpose.${r.purpose}` as MessageKey)}: <span dir="ltr">{money(r.amount)}</span> · {t(`bk.rstatus.${r.status}` as MessageKey)}</p>)}
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          {paid && <Link href={`/bookings/${b.id}/receipt`} className="inline-flex min-h-11 items-center rounded-md border border-line px-4">{t("bk.receipt")}</Link>}
          {canCancel && !cancelOpen && <Button variant="ghost" onClick={() => setCancelOpen(true)}>{t("bk.cancel")}</Button>}
        </div>
      </Card>

      {cancelOpen && (
        <Card className="space-y-3">
          <h2 className="font-semibold">{t("bk.cancelTitle")}</h2>
          {preview.data ? (
            preview.data.allowed ? <p>{fmt(t("bk.cancelRefund"), { amount: money(preview.data.refundTotal) })}</p> : <Alert tone="error">{preview.data.reason}</Alert>
          ) : <p className="text-muted">{t("common.loading")}</p>}
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("bk.cancelReason")}</span>
            <input className="min-h-11 w-full rounded-md border border-line bg-surface px-3" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex gap-2">
            <Button onClick={cancel} disabled={busy || !preview.data?.allowed} className="bg-danger hover:bg-danger">{t("bk.cancelConfirm")}</Button>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>{t("bk.keep")}</Button>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">{t("bk.timeline")}</h2>
        <ol className="rs-timeline text-sm">
          {b.timeline.map((e, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{t(`bk.ev.${e.type}` as MessageKey) ?? e.type}</span>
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
