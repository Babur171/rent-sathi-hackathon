"use client";
import { ClipboardList as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { BOOKING_STYLE, money, pkTime, useOrg } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

type Order = {
  id: string; reference: string; status: string; startAt: string; endAt: string; total: number; deposit: number;
  outbound: string; returnMethod: string; renter: string; branch: string; title: string;
};
const STATUSES = ["HELD", "CONFIRMED", "READY", "ACTIVE", "COMPLETED", "CANCELLED", "EXPIRED"];

export default function OrdersPage() {
  return <Shell><Orders /></Shell>;
}

function Orders() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const [status, setStatus] = useState("");
  const [branchId, setBranchId] = useState("");
  const q = useQuery({
    queryKey: ["orders", org?.id, status, branchId],
    enabled: !!org,
    queryFn: () => {
      const p = new URLSearchParams({ organizationId: org!.id });
      if (status) p.set("status", status);
      if (branchId) p.set("branchId", branchId);
      return api<{ items: Order[] }>(`/owner/orders?${p}`);
    },
    refetchInterval: 30_000,
  });
  if (isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!org) return <Alert>{t("nav.becomeSupplier")}</Alert>;
  const box = "min-h-11 rounded-md border border-line bg-surface px-2";

  return (
    <div className="space-y-4">
      <div>
        <WorkspaceHeading icon={HeadingIcon}>{t("ord.title")}</WorkspaceHeading>
        <p className="text-sm text-muted">{t("ord.subtitle")}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="block font-medium">{t("ord.status")}</span>
          <select className={box} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t("ord.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`bs.${s}` as MessageKey)}</option>)}
          </select>
        </label>
        {org.branches.length > 1 && (
          <label className="text-sm">
            <span className="block font-medium">{t("ord.branch")}</span>
            <select className={box} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              <option value="">{t("cal.allBranches")}</option>
              {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {q.isError && <Alert tone="error">{q.error.message}</Alert>}
      {q.data && q.data.items.length === 0 && <Card><p className="text-muted">{t("ord.none")}</p></Card>}
      {q.isPending && <p role="status" className="text-muted">{t("common.loading")}</p>}
      {!!q.data?.items.length && (
        <ul className="space-y-3 lg:hidden">
          {q.data.items.map((order) => (
            <li key={order.id}>
              <Link href={`/owner/orders/${order.id}`} className="block rounded-2xl border border-line bg-surface p-4 hover:border-primary">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <bdi className="text-xs font-semibold text-primary">{order.reference}</bdi>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BOOKING_STYLE[order.status] ?? ""}`}>{t(`bs.${order.status}` as MessageKey)}</span>
                </div>
                <p className="mt-2 font-medium" dir="auto">{order.title}</p>
                <p className="mt-1 break-words text-sm text-muted">{order.renter} · {order.branch}</p>
                <p className="mt-1 text-sm text-muted"><bdi>{pkTime(order.startAt)}</bdi> – <bdi>{pkTime(order.endAt)}</bdi></p>
                <p className="mt-2 text-sm font-semibold"><bdi>{money(order.total)}</bdi></p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q.data && q.data.items.length > 0 && (
        <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface lg:block">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-start text-xs uppercase text-muted">
              <tr>
                {["ord.ref", "ord.when", "ord.items", "ord.renter", "ord.fulfillment", "ord.total", "ord.status"].map((h) => (
                  <th key={h} className="px-3 py-2 text-start font-medium">{t(h as MessageKey)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.data.items.map((o) => (
                <tr key={o.id} className="border-t border-line hover:bg-canvas">
                  <td className="px-3 py-2"><Link className="font-medium text-primary underline" href={`/owner/orders/${o.id}`} dir="ltr">{o.reference}</Link></td>
                  <td className="px-3 py-2 whitespace-nowrap">{pkTime(o.startAt)}<br /><span className="text-muted">→ {pkTime(o.endAt)}</span></td>
                  <td className="px-3 py-2">{o.title}</td>
                  <td className="px-3 py-2">{o.renter}</td>
                  <td className="px-3 py-2">{t(`fm.${o.outbound}` as MessageKey)} / {t(`fm.${o.returnMethod}` as MessageKey)}</td>
                  <td className="px-3 py-2 whitespace-nowrap" dir="ltr">{money(o.total)}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BOOKING_STYLE[o.status] ?? ""}`}>{t(`bs.${o.status}` as MessageKey)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
