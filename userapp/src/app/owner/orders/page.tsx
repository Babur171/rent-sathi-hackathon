"use client";
import { ClipboardList as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { OrderRow, type Order } from "@/components/workspace/order-row";
import { Alert, Card, PageLoading } from "@/components/ui";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

const STATUSES = ["HELD", "CONFIRMED", "READY", "ACTIVE", "INSPECTION", "DISPUTED", "COMPLETED", "CANCELLED", "EXPIRED"];

export default function OrdersPage() {
  return <Suspense><Orders /></Suspense>;
}

function Orders() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const [status, setStatus] = useState(useSearchParams().get("status") ?? "");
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
  if (isPending) return <PageLoading label={t("common.loading")} />;
  if (!org) return <Alert>{t("nav.becomeSupplier")}</Alert>;

  return (
    <div className="rs-page space-y-5">
      <div className="rs-page-head">
        <div>
          <WorkspaceHeading icon={HeadingIcon}>{t("ord.title")}</WorkspaceHeading>
          <p>{t("ord.subtitle")}</p>
        </div>
        {org.branches.length > 1 && (
          <select aria-label={t("ord.branch")} className="min-h-11 max-w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            <option value="">{t("cal.allBranches")}</option>
            {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>
      <div role="group" aria-label={t("ord.status")} className="rs-strip">
        {["", ...STATUSES].map((s) => <button key={s} type="button" className="rs-chip" aria-pressed={status === s} onClick={() => setStatus(s)}>{t(s ? (`bs.${s}` as MessageKey) : "ord.all")}</button>)}
      </div>
      {q.isError && <Alert tone="error">{q.error.message}</Alert>}
      {q.data && q.data.items.length === 0 && <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("ord.none")}</p></Card>}
      {q.isPending && <PageLoading label={t("common.loading")} />}
      {!!q.data?.items.length && (
        <Card className="py-1 sm:py-1.5"><ul className="divide-y divide-line">{q.data.items.map((order) => <li key={order.id}><OrderRow order={order} /></li>)}</ul></Card>
      )}
    </div>
  );
}
