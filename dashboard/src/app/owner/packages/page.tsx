"use client";
import { Layers as HeadingIcon } from "lucide-react";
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
import { fmt, useOrg } from "@/lib/owner";

type Pkg = { id: string; titleEn: string; status: string; discountBps: number; branchId: string; items: { quantity: number; optional: boolean }[] };

export default function PackagesPage() {
  return (
    <Shell>
      <Packages />
    </Shell>
  );
}

function Packages() {
  const { t } = useI18n();
  const router = useRouter();
  const { org, isPending } = useOrg();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [branchId, setBranchId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ["owner-packages", org?.id],
    enabled: !!org,
    queryFn: () => api<{ items: Pkg[] }>(`/owner/packages?organizationId=${org!.id}`),
  });

  if (isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!org) return <Card><Link href="/owner/start" className="text-primary underline">{t("nav.becomeSupplier")}</Link></Card>;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const p = await api<{ id: string }>("/owner/packages", {
        method: "POST",
        body: JSON.stringify({ branchId: branchId || org.branches[0]?.id, titleEn: title.trim(), items: [] }),
      });
      router.push(`/owner/packages/${p.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const branchName = (id: string) => org.branches.find((b) => b.id === id)?.name ?? "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <WorkspaceHeading icon={HeadingIcon}>{t("pk.title")}</WorkspaceHeading>
        <Button onClick={() => setCreating((v) => !v)} aria-expanded={creating}>{t("pk.new")}</Button>
      </div>

      {creating && (
        <Card>
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <label className="flex-1 text-sm">
              {t("pk.titleEn")}
              <input required minLength={5} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} className="min-h-11 w-full rounded-md border border-line bg-surface px-3" />
            </label>
            {org.branches.length > 1 && (
              <label className="text-sm">
                {t("inv.branch")}
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="min-h-11 w-full rounded-md border border-line bg-surface px-2">
                  {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )}
            <Button type="submit">{t("pk.create")}</Button>
          </form>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
        </Card>
      )}

      {list.isError && <Alert tone="error">{list.error.message} <Button variant="ghost" onClick={() => list.refetch()}>{t("common.retry")}</Button></Alert>}
      {list.isPending && <p className="text-muted">{t("common.loading")}</p>}
      {list.data?.items.length === 0 && <Card className="rs-queue-empty"><HeadingIcon size={26} strokeWidth={1.5} aria-hidden /><p>{t("pk.empty")}</p></Card>}
      {list.data && list.data.items.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.data.items.map((p) => (
            <li key={p.id}>
              <Link href={`/owner/packages/${p.id}`} className="flex h-full min-h-36 flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface px-5 py-4 hover:border-primary">
                <span className="w-full text-xl font-semibold tracking-tight">{p.titleEn}</span>
                <span className="text-sm text-muted">{branchName(p.branchId)}</span>
                <span className="text-sm text-muted">{fmt(t("pk.itemsCount"), { n: p.items.filter((i) => !i.optional).reduce((s, i) => s + i.quantity, 0) })}</span>
                {p.discountBps > 0 && <span className="text-sm text-primary" dir="ltr">−{p.discountBps / 100}%</span>}
                <StatusBadge status={p.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
