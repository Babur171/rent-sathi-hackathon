"use client";
import { Gauge as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import Link from "next/link";
import { CalendarClock, CircleAlert, PackageCheck, Truck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, money, pkTime, useOrg } from "@/lib/owner";
import { periodRange, pkToday, scopeQuery, type Metrics, type Period, type Task } from "@/lib/ops";
import type { MessageKey } from "@/i18n/messages";

export default function OwnerOverviewPage() {
  return <Overview />;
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
    <div className="rs-overview-page space-y-6">
      <div className="rs-overview-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("ov.title")}</WorkspaceHeading><p dir="auto" className="text-start text-sm text-muted">{org.name}</p></div>
        <div className="rs-overview-controls text-sm">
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

      <div className="rs-overview-layout">
      <div className="rs-overview-main">
        {m.isError && <Alert tone="error">{m.error.message} <Button variant="ghost" onClick={() => m.refetch()}>{t("common.retry")}</Button></Alert>}
        {!d && !m.isError && <p className="text-muted">{t("common.loading")}</p>}
        {d && (<>
          <section aria-labelledby="overview-today">
            <h2 id="overview-today" className="rs-overview-section-title">{t("ov.today")}</h2>
            <div className="rs-overview-today-grid">
              <Stat icon={<Truck size={17} aria-hidden />} label={t("ov.pickups")} value={d.today.pickups} />
              <Stat icon={<CalendarClock size={17} aria-hidden />} label={t("ov.returns")} value={d.today.returns} />
              <Stat icon={<CircleAlert size={17} aria-hidden />} label={t("ov.overdue")} value={d.overdue} tone={d.overdue > 0 ? "danger" : undefined} />
              <Stat icon={<PackageCheck size={17} aria-hidden />} label={t("ov.available")} value={`${d.units.availableNow} / ${d.units.total}`} hint={d.units.inRepair ? fmt(t("ov.inRepair"), { n: d.units.inRepair }) : undefined} />
            </div>
          </section>
          <section aria-labelledby="overview-performance">
            <h2 id="overview-performance" className="rs-overview-section-title">{t("ov.performance")}</h2>
            <div className="rs-overview-performance-grid">
              <Stat label={t("ov.utilization")} value={d.utilization === null ? t("ov.na") : `${Math.round(d.utilization * 100)}%`} hint={d.utilization === null ? t("ov.naHint") : t("ov.utilHint")} ratio={d.utilization} />
              <Stat label={t("ov.earnings")} value={money(d.netEarnings)} hint={t("ov.earningsHint")} />
              <Stat label={t("ov.pending")} value={d.pendingPayouts === null ? "—" : money(d.pendingPayouts)} hint={d.pendingPayouts === null ? t("ov.pendingStaff") : undefined} />
            </div>
          </section>
          {d.overdue > 0 && <Alert tone="error">{t("ov.overdue")}: {d.overdue}. <Link href="/owner/orders" className="underline">{t("ov.seeOrders")}</Link></Alert>}
        </>)}
      </div>

      <Card className="rs-overview-agenda">
        <h2 className="mb-2 font-semibold">{t("ov.van")}</h2>
        {van.isError && <Alert tone="error">{van.error.message} <Button variant="ghost" onClick={() => van.refetch()}>{t("common.retry")}</Button></Alert>}
        {van.isPending && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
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
    </div>
  );
}

function Stat({ label, value, hint, tone, icon, ratio }: { label: string; value: string | number; hint?: string; tone?: "danger"; icon?: React.ReactNode; ratio?: number | null }) {
  return (
    <Card className="rs-stat space-y-1">
      <p className="flex items-start justify-between gap-2 text-sm font-medium text-muted">
        {label}{icon && <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-primary">{icon}</span>}
      </p>
      <p className={`text-3xl font-semibold tracking-tight tabular-nums ${tone === "danger" ? "text-danger" : ""}`}><bdi>{value}</bdi></p>
      {ratio != null && <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full bg-primary" style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }} /></div>}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </Card>
  );
}
