"use client";
import { FileText, ShieldCheck as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OpsStatus } from "@/components/workspace/ops-status";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, inputStyles, PageLoading } from "@/components/ui";
import { api, API_URL } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { mediaUrl, money } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

type Supplier = {
  id: string; name: string; ownerType: string; contactEmail: string; contactPhone: string; updatedAt: string;
  branches: { id: string; name: string; city: string; area: string }[];
  verificationFiles: { id: string; kind: string; mimeType: string; sizeBytes: number }[];
  memberships: { user: { name: string; email: string } }[];
};
type Review = {
  id: string; titleEn: string; titleUr: string | null; description: string; dailyRate: number | null; hourlyRate: number | null; deposit: number;
  organization: { name: string }; branch: { city: string; area: string }; category: { nameEn: string } | null; photos: string[];
  _count: { units: number };
};

export default function AdminPage() {
  return <AdminInner />;
}

function AdminInner() {
  const { t } = useI18n();
  const u = useMe().data!;
  const [tab, setTab] = useState<"suppliers" | "listings">("suppliers");
  // UI gate only; every admin API route checks the ADMIN role on the server.
  if (!u.platformRoles.includes("ADMIN")) return <Alert tone="error">{t("admin.denied")}</Alert>;
  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head"><WorkspaceHeading icon={HeadingIcon}>{t("admin.title")}</WorkspaceHeading><OpsStatus /></header>
      <div role="tablist" className="rs-tabs">
        {(["suppliers", "listings"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {t(k === "suppliers" ? "adm.suppliers" : "adm.listings")}
          </button>
        ))}
      </div>
      {tab === "suppliers" ? <Suppliers /> : <Listings />}
    </div>
  );
}

/** Approve / reject with a required reason for rejections. */
function Decision({ path, onDone }: { path: string; onDone: () => void }) {
  const { t } = useI18n();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: (body: { decision: "APPROVE" | "REJECT"; reason?: string }) => api(path, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: onDone,
  });
  return (
    <div className="mt-auto space-y-2">
      {m.isError && <Alert tone="error">{m.error.message}</Alert>}
      {!rejecting ? (
        <div className="flex gap-2">
          <Button onClick={() => m.mutate({ decision: "APPROVE" })} disabled={m.isPending}>{t("adm.approve")}</Button>
          <Button variant="ghost" onClick={() => setRejecting(true)}>{t("adm.reject")}</Button>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); m.mutate({ decision: "REJECT", reason: reason.trim() }); }}>
          <label className="block space-y-1.5">
            <span className="block text-sm font-semibold">{t("adm.reason")}</span>
            <textarea required minLength={5} maxLength={1000} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
              className={`${inputStyles} py-2.5`} />
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={m.isPending || reason.trim().length < 5}>{t("adm.confirmReject")}</Button>
            <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>{t("common.cancel")}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function Suppliers() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["adm-suppliers"], queryFn: () => api<{ items: Supplier[] }>("/admin/verifications?status=SUBMITTED") });
  if (q.isPending) return <PageLoading label={t("common.loading")} />;
  if (q.isError) return <Alert tone="error">{q.error.message} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>;
  if (!q.data.items.length) return <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("adm.none")}</p></Card>;
  return (
    <ul className="rs-cards-wide">
      {q.data.items.map((s) => (
        <li key={s.id}>
          <Card className="flex h-full flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold">{s.name}</h2>
              <p className="text-sm text-muted">
                {t(s.ownerType === "BUSINESS" ? "onb.business" : "onb.individual")} · {t("adm.owner")}: {s.memberships[0]?.user.name} (<span dir="ltr">{s.memberships[0]?.user.email}</span>) · <span dir="ltr">{s.contactPhone}</span>
              </p>
              <p className="text-sm">{s.branches.map((b) => `${b.name}: ${b.area}, ${b.city}`).join(" · ")}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold">{t("adm.documents")}</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {s.verificationFiles.map((f) => (
                  <li key={f.id}>
                    <a href={`${API_URL}/admin/verification-files/${f.id}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl bg-canvas px-3.5 font-semibold text-primary hover:bg-accent">
                      <FileText size={17} aria-hidden />{t(`onb.kind.${f.kind}` as MessageKey)} ({f.mimeType === "application/pdf" ? "PDF" : "image"}, {(f.sizeBytes / 1024).toFixed(0)} KB)
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <Decision path={`/admin/verifications/${s.id}/decision`} onDone={() => qc.invalidateQueries({ queryKey: ["adm-suppliers"] })} />
          </Card>
        </li>
      ))}
    </ul>
  );
}

function Listings() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["adm-listings"], queryFn: () => api<{ items: Review[] }>("/admin/listings?status=IN_REVIEW") });
  if (q.isPending) return <PageLoading label={t("common.loading")} />;
  if (q.isError) return <Alert tone="error">{q.error.message} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>;
  if (!q.data.items.length) return <Card className="rs-empty"><HeadingIcon size={24} aria-hidden /><p>{t("adm.none")}</p></Card>;
  return (
    <ul className="rs-cards-wide">
      {q.data.items.map((l) => (
        <li key={l.id}>
          <Card className="flex h-full flex-col gap-4">
            <div className="flex gap-4">
              {l.photos[0] && (
                <div className="aspect-[4/3] w-28 shrink-0 self-start overflow-hidden rounded-xl bg-accent sm:w-36">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(l.photos[0])} alt="" className="h-full w-full object-cover" />
                </div>
              )}
              <div className="min-w-0 text-sm">
                <h2 className="text-lg font-bold">{l.titleEn}</h2>
                <p className="text-muted">{l.organization.name} · {l.branch.area}, {l.branch.city} · {l.category?.nameEn}</p>
                <p dir="ltr">{money(l.hourlyRate)} / h · {money(l.dailyRate)} / day · deposit {money(l.deposit)} · {l._count.units} units · {l.photos.length} photos</p>
              </div>
            </div>
            <p className="line-clamp-4 text-sm">{l.description}</p>
            <Decision path={`/admin/listings/${l.id}/decision`} onDone={() => qc.invalidateQueries({ queryKey: ["adm-listings"] })} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
