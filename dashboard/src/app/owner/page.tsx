"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, money, pkTime, useOrg } from "@/lib/owner";
import { periodRange, pkToday, scopeQuery, type Metrics, type Period, type Task } from "@/lib/ops";
import type { MessageKey } from "@/i18n/messages";

export default function OwnerOverviewPage() {
  return <Shell><Overview /></Shell>;
}

const PERIODS: Period[] = ["p7", "p30", "pMonth"];

/** Today's work and the period's figures, for the branches the person can see. */
function Overview() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const [branchId, setBranchId] = useState("");
  const [period, setPeriod] = useState<Period>("p30");
  const range = periodRange(period);
  const m = useQuery({
    queryKey: ["metrics", org?.id, branchId, period],
    enabled: !!org,
    queryFn: () => api<Metrics>(`/owner/metrics?${scopeQuery(org!.id, range.from, range.to, branchId || undefined)}`),
  });
  const van = useQuery({
    queryKey: ["tasks", org?.id, pkToday()],
    enabled: !!org,
    queryFn: () => api<{ items: Task[] }>(`/owner/tasks?organizationId=${org!.id}&date=${pkToday()}`),
  });

  if (isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!org) return <Alert>{t("home.noOrgs")} <Link href="/owner/start" className="text-primary underline">{t("nav.becomeSupplier")}</Link></Alert>;
  const d = m.data;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("ov.title")}</h1>
        <div className="flex flex-wrap gap-3 text-sm">
          {org.branches.length > 1 && (
            <label className="space-y-1">
              <span className="block font-medium">{t("ov.branch")}</span>
              <select className="min-h-11 rounded-md border border-line bg-surface px-3" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                <option value="">{t("ov.allBranches")}</option>
                {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
          )}
          <label className="space-y-1">
            <span className="block font-medium">{t("ov.period")}</span>
            <select className="min-h-11 rounded-md border border-line bg-surface px-3" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {PERIODS.map((p) => <option key={p} value={p}>{t(`ov.${p}` as MessageKey)}</option>)}
            </select>
          </label>
        </div>
      </div>

      {m.isError && <Alert tone="error">{m.error.message}</Alert>}
      {!d && !m.isError && <p className="text-muted">{t("common.loading")}</p>}
      {d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t("ov.pickups")} value={d.today.pickups} />
            <Stat label={t("ov.returns")} value={d.today.returns} />
            <Stat label={t("ov.overdue")} value={d.overdue} tone={d.overdue > 0 ? "danger" : undefined} />
            <Stat label={t("ov.available")} value={`${d.units.availableNow} / ${d.units.total}`} hint={d.units.inRepair ? fmt(t("ov.inRepair"), { n: d.units.inRepair }) : undefined} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label={t("ov.utilization")} value={d.utilization === null ? t("ov.na") : `${Math.round(d.utilization * 100)}%`} hint={d.utilization === null ? t("ov.naHint") : t("ov.utilHint")} />
            <Stat label={t("ov.earnings")} value={money(d.netEarnings)} hint={t("ov.earningsHint")} />
            <Stat label={t("ov.pending")} value={d.pendingPayouts === null ? "—" : money(d.pendingPayouts)} hint={d.pendingPayouts === null ? t("ov.pendingStaff") : undefined} />
          </div>
          {d.overdue > 0 && <Alert tone="error">{t("ov.overdue")}: {d.overdue}. <Link href="/owner/orders" className="underline">{t("ov.seeOrders")}</Link></Alert>}
        </>
      )}

      <Card>
        <h2 className="mb-2 font-semibold">{t("ov.van")}</h2>
        {van.data?.items.length === 0 && <p className="text-sm text-muted">{t("ov.noVan")}</p>}
        <ul className="divide-y divide-line text-sm">
          {van.data?.items.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {x.window && pkTime(x.window.startsAt)} · {t(`task.${x.direction}` as MessageKey)} ·{" "}
                {x.booking && <Link href={`/owner/orders/${x.booking.id}`} className="text-primary underline" dir="ltr">{x.booking.reference}</Link>}
              </span>
              <span className="text-muted">{t(`task.st.${x.status}` as MessageKey)}{x.assigneeId ? "" : ` · ${t("task.unassigned")}`}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: "danger" }) {
  return (
    <Card className="space-y-1">
      <p className="text-sm text-muted">{label}</p>
      <p className={`text-2xl font-semibold ${tone === "danger" ? "text-danger" : ""}`} dir="ltr">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </Card>
  );
}
