"use client";
import { ChartNoAxesCombined as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, money, pkTime, useOrg } from "@/lib/owner";
import { addDays, downloadCsv, pkEndExclusive, pkStart, pkToday, scopeQuery, type Payouts, type Statement } from "@/lib/ops";
import type { MessageKey } from "@/i18n/messages";

export default function FinancePage() {
  return <Finance />;
}

const TOTALS = ["rental", "fees", "extensions", "damageAwards", "refunds", "adjustments", "earnings", "payouts"] as const;

/** U18: itemized statement, the same figures as the CSV, plus payouts. */
function Finance() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const today = pkToday();
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [branchId, setBranchId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const valid = !!from && !!to && from <= to && to <= addDays(from, 365);
  const query = org && valid ? scopeQuery(org.id, pkStart(from), pkEndExclusive(to), branchId || undefined) : "";
  const s = useQuery({ queryKey: ["statement", query], enabled: !!query, queryFn: () => api<Statement>(`/owner/statements?${query}`) });
  const isOwner = org?.role === "OWNER";
  const payouts = useQuery({ queryKey: ["payouts", org?.id], enabled: !!org && isOwner, queryFn: () => api<Payouts>(`/owner/organizations/${org!.id}/payouts`) });
  const acct = useQuery({ queryKey: ["payout-account", org?.id], enabled: !!org && isOwner, queryFn: () => api<{ last4: string } | null>(`/owner/organizations/${org!.id}/payout-account`) });

  if (isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!org) return <Alert>{t("home.noOrgs")}</Alert>;

  const csv = async () => {
    setErr(null);
    try {
      await downloadCsv(query);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="rs-finance-page space-y-6">
      <div className="rs-finance-head">
        <WorkspaceHeading icon={HeadingIcon}>{t("fin.title")}</WorkspaceHeading>
        <p className="text-sm text-muted">{t("fin.subtitle")}</p>
      </div>

      <Card className="rs-finance-filters text-sm">
        <label className="space-y-1">
          <span className="block font-medium">{t("fin.from")}</span>
          <input type="date" className="min-h-11 rounded-md border border-line bg-surface px-3" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="space-y-1">
          <span className="block font-medium">{t("fin.to")}</span>
          <input type="date" className="min-h-11 rounded-md border border-line bg-surface px-3" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
        </label>
        {org.branches.length > 1 && (
          <label className="space-y-1">
            <span className="block font-medium">{t("ov.branch")}</span>
            <select className="min-h-11 rounded-md border border-line bg-surface px-3" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">{t("ov.allBranches")}</option>
              {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
        <Button variant="ghost" disabled={!query} onClick={csv}>{t("fin.csv")}</Button>
      </Card>
      {!valid && <Alert tone="error">{from > to ? t("fin.badRange") : t("fin.tooLong")}</Alert>}
      {err && <Alert tone="error">{err}</Alert>}
      {s.isError && <Alert tone="error">{s.error.message}</Alert>}

      {s.data && (
        <>
          <div className="rs-finance-totals">
            {TOTALS.map((k) => (
              <div key={k} className={`rs-finance-metric ${k === "earnings" ? "rs-finance-metric-featured" : ""}`}>
                <p className="text-muted">{t(`fin.t.${k}` as MessageKey)}</p>
                <p dir="ltr">{money(s.data.totals[k])}</p>
              </div>
            ))}
          </div>

          <section className="rs-finance-ledger" aria-label={t("fin.desc")}>
            <div className="rs-finance-section-head"><h2>{t("fin.desc")}</h2><span>{s.data.lines.length}</span></div>
            {s.data.lines.length === 0 ? <p className="text-sm text-muted">{t("fin.none")}</p> : (
              <div className="rs-finance-lines">{s.data.lines.map((l, i) => (
                <article key={i} className="rs-finance-line">
                  <div className="rs-finance-line-main"><span className="rs-finance-line-type">{t(`fin.line.${l.type}` as MessageKey)}</span><strong>{l.description}</strong><span className="text-muted">{pkTime(l.at)} · {l.bookingId ? <Link href={`/owner/orders/${l.bookingId}`} className="text-primary underline" dir="ltr">{l.reference}</Link> : "—"}</span></div>
                  <strong className={l.amount < 0 ? "text-danger" : ""} dir="ltr">{money(l.amount)}</strong>
                </article>
              ))}</div>
            )}
          </section>

          {s.data.deposits.length > 0 && (
            <Card>
              <h2 className="mb-2 font-semibold">{t("fin.deposits")}</h2>
              <ul className="divide-y divide-line text-sm">
                {s.data.deposits.map((d, i) => (
                  <li key={i} className="flex justify-between gap-3 py-2">
                    <span>{pkTime(d.at)} · <span dir="ltr">{d.reference}</span> · {t(`fin.dep.${d.type}` as MessageKey)}</span>
                    <span dir="ltr">{money(d.amount)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {isOwner && (
        <Card className="space-y-2">
          <h2 className="font-semibold">{t("fin.payouts")}</h2>
          {acct.data === null && <Alert tone="pending">{t("fin.noAccount")} <Link href="/owner/settings" className="underline">{t("nav.settings")}</Link></Alert>}
          {payouts.data && <p className="text-sm">{fmt(t("fin.pending"), { amount: money(payouts.data.pending) })}</p>}
          {payouts.data?.items.length === 0 && <p className="text-sm text-muted">{t("fin.noPayouts")}</p>}
          <ul className="divide-y divide-line text-sm">
            {payouts.data?.items.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{pkTime(p.createdAt)} · {fmt(t("fin.payoutLine"), { amount: money(p.amount), last4: p.accountLast4, n: p.bookings })}</span>
                <span className="text-muted">{t(`pst.${p.status}` as MessageKey)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
