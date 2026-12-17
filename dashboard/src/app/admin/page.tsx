"use client";
import { ShieldCheck as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { OpsStatus } from "@/components/ops-status";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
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
  return (
    <Shell>
      <AdminInner />
    </Shell>
  );
}

function AdminInner() {
  const { t } = useI18n();
  const u = useMe().data!;
  const [tab, setTab] = useState<"suppliers" | "listings">("suppliers");
  // UI gate only; every admin API route checks the ADMIN role on the server.
  if (!u.platformRoles.includes("ADMIN")) return <Alert tone="error">{t("admin.denied")}</Alert>;
  return (
    <div className="max-w-4xl space-y-4">
      <WorkspaceHeading icon={HeadingIcon}>{t("admin.title")}</WorkspaceHeading>
      <OpsStatus />
      <div role="tablist" className="flex gap-2 border-b border-line">
        {(["suppliers", "listings"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 border-b-2 px-3 text-sm ${tab === k ? "border-primary font-semibold text-primary" : "border-transparent text-muted"}`}>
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
    <div className="space-y-2">
      {m.isError && <Alert tone="error">{m.error.message}</Alert>}
      {!rejecting ? (
        <div className="flex gap-2">
          <Button onClick={() => m.mutate({ decision: "APPROVE" })} disabled={m.isPending}>{t("adm.approve")}</Button>
          <Button variant="ghost" onClick={() => setRejecting(true)}>{t("adm.reject")}</Button>
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); m.mutate({ decision: "REJECT", reason: reason.trim() }); }}>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("adm.reason")}</span>
            <textarea required minLength={5} maxLength={1000} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-md border border-line bg-surface px-3 py-2" />
          </label>
          <div className="flex gap-2">
            <Button type="submit" className="bg-danger hover:bg-danger" disabled={m.isPending || reason.trim().length < 5}>{t("adm.confirmReject")}</Button>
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
  if (q.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (q.isError) return <Alert tone="error">{q.error.message} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>;
  if (!q.data.items.length) return <Card><p className="text-muted">{t("adm.none")}</p></Card>;
  return (
    <ul className="space-y-3">
      {q.data.items.map((s) => (
        <li key={s.id}>
          <Card className="space-y-3">
            <div>
              <h2 className="font-semibold">{s.name}</h2>
              <p className="text-sm text-muted">
                {t(s.ownerType === "BUSINESS" ? "onb.business" : "onb.individual")} · {t("adm.owner")}: {s.memberships[0]?.user.name} (<span dir="ltr">{s.memberships[0]?.user.email}</span>) · <span dir="ltr">{s.contactPhone}</span>
              </p>
              <p className="text-sm">{s.branches.map((b) => `${b.name}: ${b.area}, ${b.city}`).join(" · ")}</p>
            </div>
            <div>
              <h3 className="text-sm font-medium">{t("adm.documents")}</h3>
              <ul className="text-sm">
                {s.verificationFiles.map((f) => (
                  <li key={f.id}>
                    <a href={`${API_URL}/admin/verification-files/${f.id}`} target="_blank" rel="noreferrer" className="text-primary underline">
                      {t(`onb.kind.${f.kind}` as MessageKey)} ({f.mimeType === "application/pdf" ? "PDF" : "image"}, {(f.sizeBytes / 1024).toFixed(0)} KB) ↗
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
  if (q.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (q.isError) return <Alert tone="error">{q.error.message} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>;
  if (!q.data.items.length) return <Card><p className="text-muted">{t("adm.none")}</p></Card>;
  return (
    <ul className="space-y-3">
      {q.data.items.map((l) => (
        <li key={l.id}>
          <Card className="space-y-3">
            <div className="flex gap-3">
              {l.photos[0] && (
                <div className="aspect-[4/3] w-32 shrink-0 overflow-hidden rounded border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(l.photos[0])} alt="" className="h-full w-full object-cover" />
                </div>
              )}
              <div className="min-w-0 text-sm">
                <h2 className="text-base font-semibold">{l.titleEn}</h2>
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
