"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { countdown, type BookingView } from "@/lib/booking";
import { fmt, money, pkDateTime } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";

type Session = {
  reference: string; bookingId: string; amount: number; currency: string; status: "PENDING" | "SUCCEEDED" | "FAILED" | "VOIDED"; holdExpiresAt: string;
  extension: { id: string; status: "HELD" | "PAID" | "EXPIRED" | "CANCELLED"; newEnd: string } | null;
};

export default function PayPage() {
  return <Suspense><Pay /></Suspense>;
}

/**
 * Stand-in for a provider's hosted payment page (booking or extension). Pressing a button makes the API
 * deliver a signed provider event to its own webhook; this page then waits for the result, like a return URL.
 */
function Pay() {
  const { t } = useI18n();
  const session = useSearchParams().get("session") ?? "";
  const [sent, setSent] = useState<"success" | "fail" | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const s = useQuery({
    queryKey: ["pay-session", session],
    enabled: !!session,
    queryFn: () => api<Session>(`/dev/payments/${encodeURIComponent(session)}`),
    refetchInterval: (q) => (sent && q.state.data?.status === "PENDING" ? 1000 : false),
  });
  const b = useQuery({
    queryKey: ["booking", s.data?.bookingId],
    enabled: !!s.data,
    queryFn: () => api<BookingView>(`/bookings/${s.data!.bookingId}`),
    refetchInterval: (q) => (sent && !s.data?.extension && q.state.data?.status === "HELD" ? 1000 : false),
  });

  const complete = async (outcome: "success" | "fail") => {
    setSent(outcome);
    await api(`/dev/payments/${encodeURIComponent(session)}/complete`, { method: "POST", body: JSON.stringify({ outcome }) });
    await Promise.all([s.refetch(), b.refetch()]);
    if (outcome === "fail") setSent(null);
  };

  if (s.isError) return <Alert tone="error">{t("bk.notFound")}</Alert>;
  if (!s.data || !b.data) return <p className="text-muted">{t("common.loading")}</p>;
  const ext = s.data.extension;
  const left = countdown(ext ? s.data.holdExpiresAt : b.data.holdExpiresAt ?? s.data.holdExpiresAt, now);
  const done = ext ? ext.status === "PAID" : ["CONFIRMED", "READY"].includes(b.data.status);
  const gone = !done && (ext ? ext.status !== "HELD" : b.data.status !== "HELD") || (!done && left?.ms === 0);
  const failed = s.data.status === "FAILED";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">{t("pay.title")}</h1>
      <Card className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("pay.sim")}</p>
        <p className="text-sm text-muted">{t("pay.simNote")}</p>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt dir="ltr">{b.data.reference}</dt><dd>{ext ? fmt(t("ext.payFor"), { when: pkDateTime(ext.newEnd) }) : null}</dd></div>
          <div className="flex justify-between font-semibold"><dt>{t("pay.amount")}</dt><dd dir="ltr">{money(s.data.amount)}</dd></div>
        </dl>

        {done ? (
          <Alert tone="success">
            <p>{ext ? t("ext.paid") : t("pay.done")}</p>
            <Link href={`/bookings/${b.data.id}`} className="mt-2 inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("pay.view")}</Link>
          </Alert>
        ) : gone ? (
          <Alert tone="pending">
            <p>{ext ? t("ext.gone") : t("pay.holdGone")}</p>
            <Link href={`/bookings/${b.data.id}`} className="mt-2 inline-flex underline">{t("pay.view")}</Link>
          </Alert>
        ) : (
          <>
            {left && <p className="text-sm" aria-live="polite">{fmt(t("pay.holdLeft"), { time: left.label })}</p>}
            {failed && <Alert tone="error">{t("pay.failed")}</Alert>}
            {sent === "success" ? <p className="text-sm text-muted" role="status">{t("pay.waiting")}</p> : (
              <div className="space-y-2">
                <Button className="w-full" onClick={() => complete("success")}>{t("pay.succeed")}</Button>
                <Button variant="ghost" className="w-full" onClick={() => complete("fail")}>{t("pay.fail")}</Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
