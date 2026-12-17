"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { BookingView, Money } from "@/lib/booking";
import { money, pkDateTime } from "@/lib/format";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button } from "@/components/ui";
import { Row } from "@/components/availability";

type Receipt = {
  reference: string; issuedAt: string; status: string;
  supplier: { name: string; city: string; area: string };
  renter: { name: string };
  period: { start: string; end: string };
  lines: BookingView["lines"]; money: Money; payments: BookingView["payments"]; refunds: BookingView["refunds"]; policyVersion: string;
};

/** Printable receipt; the browser's print dialog saves it as PDF. */
export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["receipt", id], queryFn: () => api<Receipt>(`/bookings/${id}/receipt`) });
  if (q.isError) return <Alert tone="error">{q.error.message}</Alert>;
  if (!q.data) return <p className="text-muted">{t("common.loading")}</p>;
  const r = q.data;
  const refunded = r.refunds.filter((x) => x.status === "SUCCEEDED").reduce((s, x) => s + x.amount, 0);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/bookings/${id}`} className="inline-flex min-h-11 items-center text-sm text-primary underline">← {r.reference}</Link>
        <Button variant="ghost" onClick={() => window.print()}>{t("rc.print")}</Button>
      </div>
      <article className="rs-receipt space-y-5 border border-line bg-surface p-5 sm:p-8 print:border-0">
        <header className="flex flex-wrap justify-between gap-3 border-b border-dashed border-line pb-5">
          <div>
            <p className="text-lg font-semibold">RentSathi</p>
            <h1 className="rs-title text-2xl font-semibold">{t("rc.title")}</h1>
          </div>
          <div className="text-sm sm:text-end">
            <p dir="ltr" className="font-medium">{r.reference}</p>
            <p className="text-muted">{t("rc.issued")}: {pkDateTime(r.issuedAt)}</p>
            <p className="text-muted">{t(`bk.status.${r.status}` as MessageKey)}</p>
          </div>
        </header>
        <div className="rs-receipt-parties">
          <div><p className="text-muted">{t("bk.supplier")}</p><p>{r.supplier.name}</p><p>{r.supplier.area}, {r.supplier.city}</p></div>
          <div><p className="text-muted">{t("rc.renter")}</p><p>{r.renter.name}</p></div>
          <div><p className="text-muted">{t("rc.period")}</p><p>{pkDateTime(r.period.start)}</p><p>→ {pkDateTime(r.period.end)}</p></div>
        </div>
        <dl className="rs-receipt-lines">
          {r.lines.map((l) => <Row key={l.listingId} label={`${l.quantity} × ${l.title}`} value={money(l.rent)} />)}
          {r.money.discount > 0 && <Row label={t("price.discount")} value={`− ${money(r.money.discount)}`} />}
          {r.money.deliveryFee > 0 && <Row label={t("co.deliveryFee")} value={money(r.money.deliveryFee)} />}
          {r.money.collectionFee > 0 && <Row label={t("co.collectionFee")} value={money(r.money.collectionFee)} />}
          <Row label={t("co.total")} value={money(r.money.total)} />
          <Row label={t("price.deposit")} value={money(r.money.deposit)} />
          <Row strong label={t("co.totalDue")} value={money(r.money.totalDue)} />
          {refunded > 0 && <Row label={t("bk.refunds")} value={`− ${money(refunded)}`} />}
        </dl>
        <p className="text-xs text-muted">{t("rc.policy")}: {r.policyVersion}. {t("co.depositNote")}</p>
      </article>
    </div>
  );
}
