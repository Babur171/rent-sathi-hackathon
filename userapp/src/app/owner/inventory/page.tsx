"use client";
import { Boxes as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/workspace/status-badge";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { money, useOrg } from "@/lib/owner";

type Row = {
  id: string; titleEn: string; status: string; dailyRate: number | null; hourlyRate: number | null; updatedAt: string;
  branch: { name: string; city: string }; category: { nameEn: string; nameUr: string } | null;
  _count: { units: number; media: number };
};

export default function InventoryPage() {
  return <Inventory />;
}

function Inventory() {
  const { t } = useI18n();
  const router = useRouter();
  const { org, isPending: orgPending } = useOrg();
  const [status, setStatus] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [branchId, setBranchId] = useState("");
  const [error, setErr] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["owner-listings", org?.id, status],
    enabled: !!org,
    queryFn: () => api<{ items: Row[] }>(`/owner/listings?organizationId=${org!.id}${status ? `&status=${status}` : ""}`),
  });

  if (orgPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!org)
    return (
      <Card className="max-w-lg space-y-3">
        <p>{t("home.noOrgs")}</p>
        <Link href="/owner/start" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-medium text-primary-fg">{t("nav.becomeSupplier")}</Link>
      </Card>
    );

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const l = await api<{ id: string }>("/owner/listings", {
        method: "POST",
        body: JSON.stringify({ branchId: branchId || org.branches[0]?.id, titleEn: title.trim() }),
      });
      router.push(`/owner/inventory/${l.id}`);
    } catch (err) {
      setErr((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <WorkspaceHeading icon={HeadingIcon}>{t("inv.title")}</WorkspaceHeading>
        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("common.status")}
            className="min-h-11 rounded-md border border-line bg-surface px-2">
            <option value="">{t("common.all")}</option>
            {["DRAFT", "IN_REVIEW", "PUBLISHED", "REJECTED", "PAUSED", "ARCHIVED"].map((s) => <option key={s} value={s}>{t(`st.${s}` as never)}</option>)}
          </select>
          <Button onClick={() => setCreating((v) => !v)} aria-expanded={creating}>{t("inv.new")}</Button>
        </div>
      </div>

      {org.approvalStatus !== "APPROVED" && (
        <Alert tone="pending">{t("inv.notApproved")} <Link href="/owner/start" className="underline">{t("nav.profile")}</Link></Alert>
      )}

      {creating && (
        <Card>
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <label className="min-w-64 flex-1 space-y-1 text-sm">
              <span className="block font-medium">{t("inv.newTitle")}</span>
              <input required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-11 w-full rounded-md border border-line bg-surface px-3" />
            </label>
            {org.branches.length > 1 && (
              <label className="space-y-1 text-sm">
                <span className="block font-medium">{t("inv.branch")}</span>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="min-h-11 rounded-md border border-line bg-surface px-2">
                  {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.city})</option>)}
                </select>
              </label>
            )}
            <Button type="submit" disabled={!title.trim()}>{t("inv.create")}</Button>
          </form>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
        </Card>
      )}

      {list.isError && <Alert tone="error">{list.error.message} <Button variant="ghost" onClick={() => list.refetch()}>{t("common.retry")}</Button></Alert>}
      {list.isPending && <p className="text-muted">{t("common.loading")}</p>}
      {list.data?.items.length === 0 && <Card className="rs-queue-empty"><HeadingIcon size={26} strokeWidth={1.5} aria-hidden /><p>{t("inv.empty")}</p></Card>}

      {!!list.data?.items.length && (
        <ul className="rs-inventory-grid">
          {list.data.items.map((l) => (
            <li key={l.id} className="rs-inventory-tile">
              <div className="flex items-start justify-between gap-3">
                <span className="rs-inventory-icon"><HeadingIcon size={22} aria-hidden /></span>
                <StatusBadge status={l.status} />
              </div>
              <div className="min-w-0">
                <Link href={`/owner/inventory/${l.id}`} className="block text-lg font-semibold tracking-tight text-ink hover:text-primary">{l.titleEn}</Link>
                {l.category && <p className="text-sm text-muted">{l.category.nameEn}</p>}
              </div>
              <div className="rs-inventory-meta">
                <span>{l.branch.name}</span>
                <strong dir="ltr">{money(l.dailyRate)}</strong>
              </div>
              <div className="flex flex-wrap gap-3 border-t border-line pt-3 text-xs text-muted">
                <span>{t("inv.units")} {l._count.units}</span>
                <span>{t("inv.photos")} {l._count.media}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
