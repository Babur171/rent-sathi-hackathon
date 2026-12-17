"use client";
import { Boxes as HeadingIcon, ImageOff, Plus } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/workspace/status-badge";
import { Alert, Button, Card, Field, inputStyles, PageLoading } from "@/components/ui";
import { mediaUrl } from "@/lib/format";
import { api } from "@/lib/api";
import { money, useOrg } from "@/lib/owner";

type Row = {
  id: string; slug: string; titleEn: string; cover: string | null; status: string; dailyRate: number | null; hourlyRate: number | null; updatedAt: string;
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

  if (orgPending) return <PageLoading label={t("common.loading")} />;
  if (!org)
    return (
      <Card className="rs-empty">
        <HeadingIcon size={24} aria-hidden /><p>{t("home.noOrgs")}</p>
        <Button asChild><Link href="/owner/start">{t("nav.becomeSupplier")}</Link></Button>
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
    <div className="rs-page space-y-5">
      <div className="rs-page-head">
        <WorkspaceHeading icon={HeadingIcon}>{t("inv.title")}</WorkspaceHeading>
        <div className="flex flex-wrap gap-2.5">
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("common.status")}
            className="min-h-11 min-w-0 rounded-full border border-line bg-surface px-4 text-sm font-semibold">
            <option value="">{t("common.all")}</option>
            {["DRAFT", "IN_REVIEW", "PUBLISHED", "REJECTED", "PAUSED", "ARCHIVED"].map((s) => <option key={s} value={s}>{t(`st.${s}` as never)}</option>)}
          </select>
          <Button onClick={() => setCreating((v) => !v)} aria-expanded={creating}><Plus size={17} aria-hidden />{t("inv.new")}</Button>
        </div>
      </div>

      {org.approvalStatus !== "APPROVED" && (
        <Alert tone="pending">{t("inv.notApproved")} <Link href="/owner/start" className="underline">{t("nav.profile")}</Link></Alert>
      )}

      {creating && (
        <Card>
          <form onSubmit={create} className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <Field name="title" label={t("inv.newTitle")} required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
            {org.branches.length > 1 && (
              <label className="block space-y-1.5">
                <span className="block text-sm font-semibold">{t("inv.branch")}</span>
                <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputStyles}>
                  {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.city})</option>)}
                </select>
              </label>
            )}
            <Button type="submit" size="large" disabled={!title.trim()}>{t("inv.create")}</Button>
          </form>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
        </Card>
      )}

      {list.isError && <Alert tone="error">{list.error.message} <Button variant="ghost" onClick={() => list.refetch()}>{t("common.retry")}</Button></Alert>}
      {list.isPending && <PageLoading label={t("common.loading")} />}
      {list.data?.items.length === 0 && <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("inv.empty")}</p></Card>}

      {!!list.data?.items.length && (
        <ul className="rs-cards">
          {list.data.items.map((l) => (
            <li key={l.id} className="rs-inventory-tile relative">
              <div className="relative grid aspect-[16/10] place-items-center bg-accent text-primary">
                {/* eslint-disable-next-line @next/next/no-img-element -- drafts need the owner's cookie */}
                {l.cover ? <img src={mediaUrl(l.cover, l.slug)!} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <ImageOff size={26} strokeWidth={1.6} aria-hidden />}
                <span className="absolute start-3 top-3"><StatusBadge status={l.status} /></span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <Link href={`/owner/inventory/${l.id}`} className="font-heading font-bold after:absolute after:inset-0 hover:text-primary">{l.titleEn}</Link>
                <p className="text-sm text-muted">{l.category && `${l.category.nameEn} · `}{l.branch.name}</p>
                <p className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-sm text-muted">
                  <span>{t("inv.units")}: {l._count.units} · {t("inv.photos")}: {l._count.media}</span>
                  <strong className="text-base text-ink"><bdi>{money(l.dailyRate ?? l.hourlyRate)}</bdi></strong>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
