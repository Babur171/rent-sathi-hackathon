"use client";
import { ChartNoAxesCombined as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, money, pkTime, useOrg } from "@/lib/owner";
import { addDays, downloadCsv, pkEndExclusive, pkStart, pkToday, scopeQuery, type Payouts, type Statement } from "@/lib/ops";
import type { MessageKey } from "@/i18n/messages";

export default function FinancePage() {
  return <Shell><Finance /></Shell>;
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
    <div className="max-w-5xl space-y-5">
      <div>
        <WorkspaceHeading icon={HeadingIcon}>{t("fin.title")}</WorkspaceHeading>
        <p className="text-sm text-muted">{t("fin.subtitle")}</p>
      </div>

      <Card className="flex flex-wrap items-end gap-3 text-sm">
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
          <Card className="rs-finance-totals grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {TOTALS.map((k) => (
              <div key={k} className={k === "earnings" ? "font-semibold" : ""}>
                <p className="text-muted">{t(`fin.t.${k}` as MessageKey)}</p>
                <p dir="ltr">{money(s.data.totals[k])}</p>
              </div>
            ))}
          </Card>

          <Card className="overflow-x-auto">
            {s.data.lines.length === 0 ? <p className="text-sm text-muted">{t("fin.none")}</p> : (
              <table className="w-full text-sm">
                <thead className="text-start text-muted">
                  <tr><th className="py-2 text-start">{t("fin.date")}</th><th className="text-start">{t("ord.ref")}</th><th className="text-start">{t("fin.type")}</th><th className="text-start">{t("fin.desc")}</th><th className="text-end">{t("fin.amount")}</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {s.data.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="py-2 pe-3 whitespace-nowrap">{pkTime(l.at)}</td>
                      <td className="pe-3" dir="ltr">{l.bookingId ? <Link href={`/owner/orders/${l.bookingId}`} className="text-primary underline">{l.reference}</Link> : "—"}</td>
                      <td className="pe-3">{t(`fin.line.${l.type}` as MessageKey)}</td>
                      <td className="pe-3">{l.description}</td>
                      <td className={`text-end whitespace-nowrap ${l.amount < 0 ? "text-danger" : ""}`} dir="ltr">{money(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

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
