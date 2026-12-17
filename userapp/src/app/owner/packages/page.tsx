"use client";
import { Layers as HeadingIcon, Plus } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/workspace/status-badge";
import { Alert, Button, Card, Field, inputStyles, PageLoading, Pill } from "@/components/ui";
import { api } from "@/lib/api";
import { fmt, useOrg } from "@/lib/owner";

type Pkg = { id: string; titleEn: string; status: string; discountBps: number; branchId: string; items: { quantity: number; optional: boolean }[] };

export default function PackagesPage() {
  return <Packages />;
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

  if (isPending) return <PageLoading label={t("common.loading")} />;
  if (!org) return <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><Button asChild><Link href="/owner/start">{t("nav.becomeSupplier")}</Link></Button></Card>;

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
    <div className="rs-page space-y-5">
      <div className="rs-page-head">
        <WorkspaceHeading icon={HeadingIcon}>{t("pk.title")}</WorkspaceHeading>
        <Button onClick={() => setCreating((v) => !v)} aria-expanded={creating}><Plus size={17} aria-hidden />{t("pk.new")}</Button>
      </div>

      {creating && (
        <Card>
          <form onSubmit={create} className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <Field name="title" label={t("pk.titleEn")} required minLength={5} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
            {org.branches.length > 1 && (
              <label className="block space-y-1.5">
                <span className="block text-sm font-semibold">{t("inv.branch")}</span>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputStyles}>
                  {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )}
            <Button type="submit" size="large">{t("pk.create")}</Button>
          </form>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
        </Card>
      )}

      {list.isError && <Alert tone="error">{list.error.message} <Button variant="ghost" onClick={() => list.refetch()}>{t("common.retry")}</Button></Alert>}
      {list.isPending && <PageLoading label={t("common.loading")} />}
      {list.data?.items.length === 0 && <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("pk.empty")}</p></Card>}
      {list.data && list.data.items.length > 0 && (
        <ul className="rs-cards">
          {list.data.items.map((p) => (
            <li key={p.id}>
              <Link href={`/owner/packages/${p.id}`} className="rs-inventory-tile h-full gap-5 p-5">
                <span className="flex items-start justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary"><HeadingIcon size={21} aria-hidden /></span>
                  <StatusBadge status={p.status} />
                </span>
                <span className="mt-auto">
                  <span className="block font-heading text-lg font-bold">{p.titleEn}</span>
                  <span className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                    {branchName(p.branchId)} · {fmt(t("pk.itemsCount"), { n: p.items.filter((i) => !i.optional).reduce((s, i) => s + i.quantity, 0) })}
                    {p.discountBps > 0 && <Pill className="bg-highlight text-highlight-fg"><bdi>−{p.discountBps / 100}%</bdi></Pill>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
