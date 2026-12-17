"use client";
import { Gauge as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import Link from "next/link";
import { CalendarClock, CircleAlert, PackageCheck, Plus, Truck, type LucideIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { OrderRow, type Order } from "@/components/workspace/order-row";
import { Alert, Button, Card, PageLoading } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, money, pkTime, useOrg } from "@/lib/owner";
import { periodRange, pkStart, pkToday, scopeQuery, type Metrics, type Period, type Task } from "@/lib/ops";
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

  const next = useQuery({
    queryKey: ["orders", org?.id, "next", branchId],
    enabled: !!org,
    queryFn: () => api<{ items: Order[] }>(`/owner/orders?${new URLSearchParams({ organizationId: org!.id, from: pkStart(pkToday()), ...(branchId ? { branchId } : {}) })}`),
  });
  const upcoming = (next.data?.items ?? []).filter((o) => ["HELD", "CONFIRMED", "READY"].includes(o.status)).slice(0, 5);

  if (isPending) return <PageLoading label={t("common.loading")} />;
  if (!org) return <Alert>{t("home.noOrgs")} <Link href="/owner/start" className="font-semibold text-primary underline">{t("nav.becomeSupplier")}</Link></Alert>;
  const d = m.data;

  return (
    <div className="rs-page space-y-7">
      <div className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("ov.title")}</WorkspaceHeading><p dir="auto" className="text-start">{org.name}</p></div>
        <div className="flex flex-wrap gap-2.5">
          {org.branches.length > 1 && (
            <select aria-label={t("ov.branch")} className={filter} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">{t("ov.allBranches")}</option>
              {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
          <select aria-label={t("ov.period")} className={filter} value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            {PERIODS.map((p) => <option key={p} value={p}>{t(`ov.${p}` as MessageKey)}</option>)}
          </select>
          <Button asChild><Link href="/owner/inventory"><Plus size={17} aria-hidden />{t("inv.new")}</Link></Button>
        </div>
      </div>

      {m.isError && <Alert tone="error">{m.error.message} <Button variant="ghost" onClick={() => m.refetch()}>{t("common.retry")}</Button></Alert>}
      {!d && !m.isError && <PageLoading label={t("common.loading")} />}
      {d && (<>
        {d.overdue > 0 && <Alert tone="error">{t("ov.overdue")}: {d.overdue}. <Link href="/owner/orders?status=ACTIVE" className="font-semibold underline">{t("ov.seeOrders")}</Link></Alert>}
        <section aria-labelledby="overview-today">
          <h2 id="overview-today" className="rs-section-title">{t("ov.today")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Stat icon={Truck} label={t("ov.pickups")} value={d.today.pickups} />
            <Stat icon={CalendarClock} label={t("ov.returns")} value={d.today.returns} />
            <Stat icon={CircleAlert} label={t("ov.overdue")} value={d.overdue} tone={d.overdue > 0 ? "danger" : undefined} />
            <Stat icon={PackageCheck} label={t("ov.available")} value={`${d.units.availableNow} / ${d.units.total}`} hint={d.units.inRepair ? fmt(t("ov.inRepair"), { n: d.units.inRepair }) : undefined} />
          </div>
        </section>
        <section aria-labelledby="overview-performance">
          <h2 id="overview-performance" className="rs-section-title">{t("ov.performance")}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-primary p-5 text-primary-fg sm:p-6">
              <p className="text-sm font-semibold">{t("ov.earnings")}</p>
              <p className="mt-2 font-heading text-3xl font-extrabold tracking-tight tabular-nums"><bdi>{money(d.netEarnings)}</bdi></p>
              <p className="mt-2 text-xs">{t("ov.earningsHint")}</p>
            </div>
            <Stat label={t("ov.pending")} value={d.pendingPayouts === null ? "—" : money(d.pendingPayouts)} hint={d.pendingPayouts === null ? t("ov.pendingStaff") : undefined} />
            <Stat label={t("ov.utilization")} value={d.utilization === null ? t("ov.na") : `${Math.round(d.utilization * 100)}%`} hint={d.utilization === null ? t("ov.naHint") : t("ov.utilHint")} ratio={d.utilization} />
          </div>
        </section>
      </>)}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="font-bold">{t("ov.next")}</h2>
            <Button asChild variant="link" className="px-0"><Link href="/owner/orders">{t("ov.seeOrders")}</Link></Button>
          </div>
          {next.isError && <Alert tone="error">{next.error.message}</Alert>}
          {next.isPending && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          {next.isSuccess && upcoming.length === 0 && <p className="text-sm text-muted">{t("ord.none")}</p>}
          <ul className="divide-y divide-line">{upcoming.map((order) => <li key={order.id}><OrderRow order={order} /></li>)}</ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">{t("ov.van")}</h2>
          {van.isError && <Alert tone="error">{van.error.message} <Button variant="ghost" onClick={() => van.refetch()}>{t("common.retry")}</Button></Alert>}
          {van.isPending && <p role="status" className="text-sm text-muted">{t("common.loading")}</p>}
          {van.data?.items.length === 0 && <p className="text-sm text-muted">{t("ov.noVan")}</p>}
          <ul className="divide-y divide-line text-sm">
            {van.data?.items.map((x) => (
              <li key={x.id} className="py-3 first:pt-0">
                <p className="font-semibold">{x.window && pkTime(x.window.startsAt)}</p>
                <p className="flex flex-wrap items-center justify-between gap-2 text-muted">
                  <span>{t(`task.${x.direction}` as MessageKey)} {x.booking && <Link href={`/owner/orders/${x.booking.id}`} className="inline-flex min-h-6 items-center font-semibold text-primary underline"><bdi>{x.booking.reference}</bdi></Link>}</span>
                  <span>{t(`task.st.${x.status}` as MessageKey)}{x.assigneeId ? "" : ` · ${t("task.unassigned")}`}</span>
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

const filter = "min-h-11 min-w-0 max-w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold";

function Stat({ label, value, hint, tone, icon: Icon, ratio }: { label: string; value: string | number; hint?: string; tone?: "danger"; icon?: LucideIcon; ratio?: number | null }) {
  return (
    <Card>
      {Icon && <span className={`mb-4 grid size-10 place-items-center rounded-xl ${tone === "danger" ? "bg-danger-bg text-danger" : "bg-accent text-primary"}`}><Icon size={19} aria-hidden /></span>}
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className={`mt-1 font-heading text-3xl font-extrabold tracking-tight tabular-nums ${tone === "danger" ? "text-danger" : ""}`}><bdi>{value}</bdi></p>
      {ratio != null && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }} /></div>}
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </Card>
  );
}
