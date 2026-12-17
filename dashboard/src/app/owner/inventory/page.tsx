"use client";
import { Boxes as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/status-badge";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { money, useOrg } from "@/lib/owner";

type Row = {
  id: string; titleEn: string; status: string; dailyRate: number | null; hourlyRate: number | null; updatedAt: string;
  branch: { name: string; city: string }; category: { nameEn: string; nameUr: string } | null;
  _count: { units: number; media: number };
};

export default function InventoryPage() {
  return (
    <Shell>
      <Inventory />
    </Shell>
  );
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
        <Link href="/owner/start" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("nav.becomeSupplier")}</Link>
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
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-start text-muted">
              <tr>
                <th scope="col" className="p-3 text-start font-medium">{t("ed.titleEn")}</th>
                <th scope="col" className="p-3 text-start font-medium">{t("common.status")}</th>
                <th scope="col" className="p-3 text-start font-medium">{t("inv.branch")}</th>
                <th scope="col" className="p-3 text-start font-medium">{t("ed.daily")}</th>
                <th scope="col" className="p-3 text-start font-medium">{t("inv.units")}</th>
                <th scope="col" className="p-3 text-start font-medium">{t("inv.photos")}</th>
              </tr>
            </thead>
            <tbody>
              {list.data.items.map((l) => (
                <tr key={l.id} className="border-t border-line hover:bg-canvas">
                  <td className="p-3">
                    <Link href={`/owner/inventory/${l.id}`} className="font-medium text-primary underline-offset-2 hover:underline">{l.titleEn}</Link>
                    {l.category && <p className="text-xs text-muted">{l.category.nameEn}</p>}
                  </td>
                  <td className="p-3"><StatusBadge status={l.status} /></td>
                  <td className="p-3">{l.branch.name}</td>
                  <td className="p-3" dir="ltr">{money(l.dailyRate)}</td>
                  <td className="p-3">{l._count.units}</td>
                  <td className="p-3">{l._count.media}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
