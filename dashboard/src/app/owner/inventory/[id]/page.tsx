"use client";
import { Boxes as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace-heading";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shell } from "@/components/shell";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/status-badge";
import { Alert, Button, Card } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { mediaUrl, paisa, rupees, uploadFile, useCategories, useOrg } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

const USERAPP = process.env.NEXT_PUBLIC_USERAPP_URL ?? "http://localhost:3000";

type Unit = { id: string; assetTag: string; serial: string | null; condition: string; status: string; version: number };
type Listing = {
  id: string; slug: string; status: string; version: number; branchId: string; categoryId: string | null;
  titleEn: string; titleUr: string | null; description: string; specs: Record<string, string>; accessories: string[];
  hourlyRate: number | null; dailyRate: number | null; deposit: number; minDurationMinutes: number;
  prepBufferMinutes: number; turnaroundMinutes: number; selfPickup: boolean; delivery: boolean; deliveryFee: number;
  rejectionReason: string | null; publishedAt: string | null;
  media: { id: string; url: string; width: number; height: number }[];
  units: Unit[];
  publicationIssues: { field: string; message: string }[];
};

export default function EditListingPage() {
  return (
    <Shell>
      <Editor />
    </Shell>
  );
}

const input = "min-h-11 w-full rounded-md border border-line bg-surface px-3";

function Editor() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const router = useRouter();
  const cats = useCategories();
  const { org } = useOrg();
  const key = ["owner-listing", id];
  const q = useQuery({ queryKey: key, queryFn: () => api<Listing>(`/owner/listings/${id}`) });

  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string; conflict?: boolean } | null>(null);

  // Load the server copy into the form (also after save, so the form shows what was stored).
  useEffect(() => {
    const l = q.data;
    if (!l) return;
    setForm({
      titleEn: l.titleEn, categoryId: l.categoryId ?? "", branchId: l.branchId, description: l.description,
      hourlyRate: rupees(l.hourlyRate), dailyRate: rupees(l.dailyRate), deposit: rupees(l.deposit), deliveryFee: rupees(l.deliveryFee),
      minDurationMinutes: String(l.minDurationMinutes), prepBufferMinutes: String(l.prepBufferMinutes), turnaroundMinutes: String(l.turnaroundMinutes),
      selfPickup: l.selfPickup, delivery: l.delivery,
      specs: Object.entries(l.specs).map(([k, v]) => `${k}: ${v}`).join("\n"),
      accessories: l.accessories.join("\n"),
    });
  }, [q.data]);

  const apply = (l: Listing) => qc.setQueryData(key, l);
  const onError = (e: unknown) => {
    if (e instanceof ApiRequestError) {
      setFieldErrors(e.body?.fieldErrors ?? {});
      setMessage({ tone: "error", text: e.status === 409 && e.body?.message?.includes("changed") ? t("common.conflict") : (e.body?.message ?? e.message), conflict: e.status === 409 });
    } else setMessage({ tone: "error", text: (e as Error).message });
  };
  const ok = (l: Listing, text = t("common.saved")) => {
    apply(l);
    setFieldErrors({});
    setMessage({ tone: "success", text });
    qc.invalidateQueries({ queryKey: ["owner-listings"] });
  };

  const save = useMutation({
    mutationFn: () => {
      const s = (k: string) => String(form[k] ?? "");
      const specs = Object.fromEntries(
        s("specs").split("\n").map((line) => line.split(/:([\s\S]*)/)).filter(([k, v]) => k?.trim() && v?.trim()).map(([k, v]) => [k!.trim(), v!.trim()]),
      );
      return api<Listing>(`/owner/listings/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          version: q.data!.version,
          titleEn: s("titleEn"), categoryId: s("categoryId") || null, branchId: s("branchId"),
          description: s("description"),
          hourlyRate: paisa(s("hourlyRate")), dailyRate: paisa(s("dailyRate")), deposit: paisa(s("deposit")) ?? 0, deliveryFee: paisa(s("deliveryFee")) ?? 0,
          minDurationMinutes: Number(s("minDurationMinutes")), prepBufferMinutes: Number(s("prepBufferMinutes")), turnaroundMinutes: Number(s("turnaroundMinutes")),
          selfPickup: !!form.selfPickup, delivery: !!form.delivery,
          specs, accessories: s("accessories").split("\n").map((a) => a.trim()).filter(Boolean),
        }),
      });
    },
    onSuccess: (l) => ok(l),
    onError,
  });

  const action = useMutation({
    mutationFn: (a: "submit" | "pause" | "resume" | "archive" | "duplicate") => api<Listing>(`/owner/listings/${id}/${a}`, { method: "POST" }),
    onSuccess: (l, a) => (a === "duplicate" ? router.push(`/owner/inventory/${l.id}`) : ok(l, t(`st.${l.status}` as MessageKey))),
    onError,
  });

  const photo = useMutation({
    mutationFn: async (files: File[]) => {
      let last: Listing | null = null;
      for (const f of files) last = await uploadFile<Listing>(`/owner/listings/${id}/media`, f);
      return last!;
    },
    onSuccess: (l) => ok(l),
    onError,
  });
  const photoOp = useMutation({
    mutationFn: ({ mediaId, op }: { mediaId: string; op: "delete" | "cover" }) =>
      op === "delete"
        ? api<Listing>(`/owner/listings/${id}/media/${mediaId}`, { method: "DELETE" })
        : api<Listing>(`/owner/listings/${id}/media/${mediaId}/cover`, { method: "POST" }),
    onSuccess: (l) => ok(l),
    onError,
  });

  const [unit, setUnit] = useState({ assetTag: "", serial: "", condition: "GOOD" });
  const addUnit = useMutation({
    mutationFn: () => api<Listing>(`/owner/listings/${id}/units`, {
      method: "POST", body: JSON.stringify({ assetTag: unit.assetTag.trim(), serial: unit.serial.trim() || null, condition: unit.condition }),
    }),
    onSuccess: (l) => { ok(l); setUnit({ assetTag: "", serial: "", condition: "GOOD" }); },
    onError,
  });
  const editUnit = useMutation({
    mutationFn: (u: { id: string; version: number; status?: string; condition?: string }) =>
      api<Listing>(`/owner/units/${u.id}`, { method: "PATCH", body: JSON.stringify({ version: u.version, status: u.status, condition: u.condition }) }),
    onSuccess: (l) => ok(l),
    onError,
  });

  if (q.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (q.isError) return <Alert tone="error">{q.error.message} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>;

  const l = q.data;
  const archived = l.status === "ARCHIVED";
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));
  const fe = (k: string) => fieldErrors[k]?.[0];
  const text = (k: string, label: MessageKey, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block space-y-1 text-sm">
      <span className="font-medium">{t(label)}</span>
      <input className={`${input} ${fe(k) ? "border-danger" : ""}`} value={String(form[k] ?? "")} onChange={set(k)} disabled={archived} aria-invalid={!!fe(k)} {...props} />
      {fe(k) && <span className="text-danger">{fe(k)}</span>}
    </label>
  );

  return (
    <div className="max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/owner/inventory" className="text-sm text-primary underline">← {t("inv.title")}</Link>
          <WorkspaceHeading icon={HeadingIcon}>{l.titleEn}</WorkspaceHeading>
        </div>
        <StatusBadge status={l.status} />
      </div>

      {message && (
        <Alert tone={message.tone}>
          {message.text}
          {message.conflict && <Button variant="ghost" className="ms-2" onClick={() => { setMessage(null); q.refetch(); }}>{t("common.reload")}</Button>}
        </Alert>
      )}
      {l.status === "REJECTED" && l.rejectionReason && <Alert tone="error"><strong>{t("ed.rejected")}</strong> {l.rejectionReason}</Alert>}

      {/* Lifecycle actions */}
      <Card className="flex flex-wrap items-center gap-2">
        {["DRAFT", "REJECTED"].includes(l.status) && (
          <Button onClick={() => action.mutate("submit")} disabled={action.isPending || org?.approvalStatus !== "APPROVED"}>{t("ed.submit")}</Button>
        )}
        {["PUBLISHED", "IN_REVIEW"].includes(l.status) && <Button variant="ghost" onClick={() => action.mutate("pause")} disabled={action.isPending}>{t("ed.pause")}</Button>}
        {l.status === "PAUSED" && <Button onClick={() => action.mutate("resume")} disabled={action.isPending}>{t("ed.resume")}</Button>}
        <Button variant="ghost" onClick={() => action.mutate("duplicate")} disabled={action.isPending}>{t("ed.duplicate")}</Button>
        {!archived && (
          <Button variant="ghost" className="text-danger" onClick={() => confirm(t("ed.archiveConfirm")) && action.mutate("archive")} disabled={action.isPending}>{t("ed.archive")}</Button>
        )}
        {l.status === "PUBLISHED" && <a href={`${USERAPP}/equipment/${l.slug}`} target="_blank" rel="noreferrer" className="ms-auto text-sm text-primary underline">{t("ed.view")} ↗</a>}
        {org?.approvalStatus !== "APPROVED" && <p className="w-full text-sm text-pending">{t("inv.notApproved")}</p>}
      </Card>

      <nav aria-label={t("ed.details")} className="rs-section-nav">
        {(["checklist", "details", "pricing", "rules", "fulfillment", "photos", "units"] as const).map((section) =>
          <a key={section} href={`#inventory-${section}`}>{t(`ed.${section}`)}</a>)}
      </nav>

      {/* Publication checklist */}
      <Card>
        <h2 id="inventory-checklist" className="mb-2 font-semibold">{t("ed.checklist")}</h2>
        {l.publicationIssues.length === 0 ? (
          <p className="text-success">✓ {t("ed.ready")}</p>
        ) : (
          <ul className="list-inside list-disc text-sm text-pending">{l.publicationIssues.map((i) => <li key={i.field}>{i.message}</li>)}</ul>
        )}
        {l.status === "PUBLISHED" && <p className="mt-2 text-xs text-muted">{t("ed.reviewNote")}</p>}
      </Card>

      <form onSubmit={(e) => { e.preventDefault(); setMessage(null); save.mutate(); }} className="space-y-4">
        <Card className="space-y-4">
          <h2 id="inventory-details" className="font-semibold">{t("ed.details")}</h2>
          {text("titleEn", "ed.titleEn", { maxLength: 100 })}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t("ed.category")}</span>
              <select className={input} value={String(form.categoryId ?? "")} onChange={set("categoryId")} disabled={archived}>
                <option value="">{t("ed.chooseCategory")}</option>
                {cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
              </select>
              {fe("categoryId") && <span className="text-danger">{fe("categoryId")}</span>}
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{t("inv.branch")}</span>
              <select className={input} value={String(form.branchId ?? "")} onChange={set("branchId")} disabled={archived}>
                {org?.branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.city})</option>)}
              </select>
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("ed.description")}</span>
            <textarea rows={5} maxLength={4000} className={`${input} py-2`} value={String(form.description ?? "")} onChange={set("description")} disabled={archived} />
            <span className="text-xs text-muted" dir="ltr">{String(form.description ?? "").length} / 4000</span>
            {fe("description") && <span className="block text-danger">{fe("description")}</span>}
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("ed.specs")}</span>
            <textarea rows={4} className={`${input} py-2`} dir="ltr" value={String(form.specs ?? "")} onChange={set("specs")} disabled={archived} />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">{t("ed.accessories")}</span>
            <textarea rows={3} className={`${input} py-2`} value={String(form.accessories ?? "")} onChange={set("accessories")} disabled={archived} />
          </label>
        </Card>

        <Card className="space-y-4">
          <h2 id="inventory-pricing" className="font-semibold">{t("ed.pricing")}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {text("hourlyRate", "ed.hourly", { type: "number", min: 1, dir: "ltr", inputMode: "numeric" })}
            {text("dailyRate", "ed.daily", { type: "number", min: 1, dir: "ltr", inputMode: "numeric" })}
            {text("deposit", "ed.deposit", { type: "number", min: 0, dir: "ltr", inputMode: "numeric" })}
          </div>
          <h2 id="inventory-rules" className="font-semibold">{t("ed.rules")}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {text("minDurationMinutes", "ed.minDuration", { type: "number", min: 30, step: 30, dir: "ltr" })}
            {text("prepBufferMinutes", "ed.prep", { type: "number", min: 0, dir: "ltr" })}
            {text("turnaroundMinutes", "ed.turnaround", { type: "number", min: 0, dir: "ltr" })}
          </div>
          <h2 id="inventory-fulfillment" className="font-semibold">{t("ed.fulfillment")}</h2>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={!!form.selfPickup} onChange={set("selfPickup")} disabled={archived} /> {t("ed.selfPickup")}</label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={!!form.delivery} onChange={set("delivery")} disabled={archived} /> {t("ed.delivery")}</label>
          {form.delivery && <div className="max-w-xs">{text("deliveryFee", "ed.deliveryFee", { type: "number", min: 0, dir: "ltr" })}</div>}
        </Card>

        {!archived && <Button type="submit" disabled={save.isPending}>{save.isPending ? t("common.loading") : t("common.save")}</Button>}
      </form>

      {/* Photos */}
      <Card className="space-y-3">
        <h2 id="inventory-photos" className="font-semibold">{t("ed.photos")} <span className="text-sm font-normal text-muted" dir="ltr">({l.media.length}/10)</span></h2>
        <p className="text-sm text-muted">{t("ed.photosHint")}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {l.media.map((m, i) => (
            <li key={m.id} className="space-y-1">
              <div className="aspect-[4/3] overflow-hidden rounded border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mediaUrl(m.url)} alt="" className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-wrap gap-1 text-xs">
                {i === 0 ? <span className="rounded bg-primary px-2 py-1 text-primary-fg">{t("ed.cover")}</span>
                  : <button className="min-h-8 underline" onClick={() => photoOp.mutate({ mediaId: m.id, op: "cover" })}>{t("ed.makeCover")}</button>}
                {!archived && <button className="min-h-8 text-danger underline" onClick={() => photoOp.mutate({ mediaId: m.id, op: "delete" })}>{t("common.remove")}</button>}
              </div>
            </li>
          ))}
        </ul>
        {!archived && l.media.length < 10 && (
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line bg-surface px-4 font-medium hover:bg-canvas">
            {photo.isPending ? t("common.loading") : t("ed.addPhoto")}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
              onChange={(e) => { const files = Array.from(e.target.files ?? []).slice(0, 10 - l.media.length); if (files.length) photo.mutate(files); e.target.value = ""; }} />
          </label>
        )}
      </Card>

      {/* Units */}
      <Card className="space-y-3">
        <h2 id="inventory-units" className="font-semibold">{t("ed.units")}</h2>
        <p className="text-sm text-muted">{t("ed.unitsHint")}</p>
        {l.units.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="py-2 text-start font-medium">{t("ed.assetTag")}</th>
                <th scope="col" className="py-2 text-start font-medium">{t("ed.condition")}</th>
                <th scope="col" className="py-2 text-start font-medium">{t("common.status")}</th>
              </tr>
            </thead>
            <tbody>
              {l.units.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="py-2" dir="ltr">{u.assetTag}{u.serial && <span className="text-muted"> · {u.serial}</span>}</td>
                  <td className="py-2">
                    <select aria-label={t("ed.condition")} className="min-h-11 rounded-md border border-line bg-surface px-2" value={u.condition} disabled={archived}
                      onChange={(e) => editUnit.mutate({ id: u.id, version: u.version, condition: e.target.value })}>
                      {["NEW", "GOOD", "FAIR", "NEEDS_REPAIR"].map((c) => <option key={c} value={c}>{t(`ed.cond.${c}` as MessageKey)}</option>)}
                    </select>
                  </td>
                  <td className="py-2">
                    <select aria-label={t("common.status")} className="min-h-11 rounded-md border border-line bg-surface px-2" value={u.status} disabled={archived}
                      onChange={(e) => editUnit.mutate({ id: u.id, version: u.version, status: e.target.value })}>
                      {["READY", "MAINTENANCE", "RETIRED"].map((s) => <option key={s} value={s}>{t(`ed.ustat.${s}` as MessageKey)}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!archived && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); addUnit.mutate(); }}>
            <label className="space-y-1 text-sm">
              <span className="block font-medium">{t("ed.assetTag")}</span>
              <input required maxLength={40} pattern="[A-Za-z0-9._\-]+" dir="ltr" className={input} value={unit.assetTag} onChange={(e) => setUnit({ ...unit, assetTag: e.target.value })} />
              {fe("assetTag") && <span className="text-danger">{fe("assetTag")}</span>}
            </label>
            <label className="space-y-1 text-sm">
              <span className="block font-medium">{t("ed.serial")}</span>
              <input maxLength={80} dir="ltr" className={input} value={unit.serial} onChange={(e) => setUnit({ ...unit, serial: e.target.value })} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="block font-medium">{t("ed.condition")}</span>
              <select className={input} value={unit.condition} onChange={(e) => setUnit({ ...unit, condition: e.target.value })}>
                {["NEW", "GOOD", "FAIR"].map((c) => <option key={c} value={c}>{t(`ed.cond.${c}` as MessageKey)}</option>)}
              </select>
            </label>
            <Button type="submit" disabled={addUnit.isPending || !unit.assetTag.trim()}>{t("common.add")}</Button>
          </form>
        )}
      </Card>
    </div>
  );
}
