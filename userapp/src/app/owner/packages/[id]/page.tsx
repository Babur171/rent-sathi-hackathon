"use client";
import { Layers as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PACKAGE_LIMITS, quotePackage } from "@rentsathi/shared";
import { useI18n } from "@/components/i18n-provider";
import { StatusBadge } from "@/components/workspace/status-badge";
import { Alert, Button, Card } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { fmt, money, useOrg, type ListingRow } from "@/lib/owner";

const input = "min-h-11 w-full rounded-md border border-line bg-surface px-3";

type Item = { listingId: string; quantity: number; optional: boolean };
type Pkg = {
  id: string; slug: string; status: string; version: number; branchId: string; organizationId: string;
  titleEn: string; titleUr: string | null; description: string; discountBps: number;
  items: (Item & { listing: ListingRow })[];
  issues: { field: string; message: string }[];
};

const PREVIEW = [240, 480, 1440, 2880, 4320];

export default function EditPackagePage() {
  return <Editor />;
}

function Editor() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const qc = useQueryClient();
  const { org } = useOrg();
  const q = useQuery({ queryKey: ["owner-package", id], queryFn: () => api<Pkg>(`/owner/packages/${id}`) });
  const listings = useQuery({
    queryKey: ["owner-listings", org?.id, ""],
    enabled: !!org,
    queryFn: () => api<{ items: ListingRow[] }>(`/owner/listings?organizationId=${org!.id}`),
  });

  const [form, setForm] = useState({ titleEn: "", description: "", discountPct: "0" });
  const [items, setItems] = useState<Item[]>([]);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [minutes, setMinutes] = useState(1440);

  useEffect(() => {
    if (!q.data || dirty) return;
    setForm({ titleEn: q.data.titleEn, description: q.data.description, discountPct: String(q.data.discountBps / 100) });
    setItems(q.data.items.map(({ listingId, quantity, optional }) => ({ listingId, quantity, optional })));
  }, [q.data, dirty]);

  const onError = (e: unknown) => {
    if (e instanceof ApiRequestError) {
      setErrors(e.body?.fieldErrors ?? {});
      setMessage({ tone: "error", text: e.message });
    } else setMessage({ tone: "error", text: (e as Error).message });
  };
  const save = useMutation({
    mutationFn: () => api<Pkg>(`/owner/packages/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        version: q.data!.version,
        titleEn: form.titleEn.trim(),
        description: form.description.trim(),
        discountBps: Math.round(Number(form.discountPct || 0) * 100),
        items,
      }),
    }),
    onSuccess: (p) => {
      qc.setQueryData(["owner-package", id], p);
      setDirty(false); setErrors({}); setMessage({ tone: "success", text: t("common.saved") });
      qc.invalidateQueries({ queryKey: ["owner-packages"] });
    },
    onError,
  });
  const act = useMutation({
    mutationFn: (action: "publish" | "pause" | "archive") => api<Pkg>(`/owner/packages/${id}/${action}`, { method: "POST" }),
    onSuccess: (p) => {
      qc.setQueryData(["owner-package", id], p);
      setErrors({}); setMessage(null);
      qc.invalidateQueries({ queryKey: ["owner-packages"] });
    },
    onError,
  });

  // Same pricing code as the server, so the preview matches what renters see.
  const branchListings = useMemo(
    () => (listings.data?.items ?? []).filter((l) => l.branchId === q.data?.branchId && l.status !== "ARCHIVED"),
    [listings.data, q.data?.branchId],
  );
  const preview = useMemo(() => {
    const lines = items.flatMap((i) => {
      const l = branchListings.find((x) => x.id === i.listingId);
      return l ? [{ ...i, deposit: l.deposit, hourlyRate: l.hourlyRate, dailyRate: l.dailyRate, minDurationMinutes: l.minDurationMinutes }] : [];
    });
    const bps = Math.round(Number(form.discountPct || 0) * 100);
    if (!lines.length || bps < 0 || bps > PACKAGE_LIMITS.maxDiscountBps) return null;
    return quotePackage(lines, bps, minutes);
  }, [items, branchListings, form.discountPct, minutes]);

  if (q.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (q.isError) return <Alert tone="error">{q.error.message}</Alert>;
  const p = q.data;
  const editable = p.status !== "ARCHIVED";
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setDirty(true); };
  const setItem = (i: number, patch: Partial<Item>) => { setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  const unused = branchListings.filter((l) => !items.some((i) => i.listingId === l.id));
  const err = (k: string) => errors[k]?.[0];

  return (
    <div className="rs-page space-y-5">
      <Link href="/owner/packages" className="inline-block min-h-11 py-2.5 text-sm text-primary underline">← {t("pk.back")}</Link>
      <header className="rs-page-head">
        <WorkspaceHeading icon={HeadingIcon}>{p.titleEn}</WorkspaceHeading>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={p.status} />
          {p.status === "PUBLISHED" && <a href={`/packages/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm underline">{t("pk.view")}</a>}
        </div>
      </header>

      {message && <Alert tone={message.tone}>{message.text}{Object.values(errors).flat().length > 0 && <ul className="mt-1 list-inside list-disc">{Object.values(errors).flat().map((m) => <li key={m}>{m}</li>)}</ul>}</Alert>}
      {p.issues.length > 0 && p.status !== "PUBLISHED" && (
        <Alert tone="pending">
          <p className="font-medium">{t("pk.issues")}</p>
          <ul className="list-inside list-disc">{p.issues.map((i) => <li key={i.message}>{i.message}</li>)}</ul>
        </Alert>
      )}

      <form className="rs-editor-layout" onSubmit={(e) => { e.preventDefault(); setMessage(null); save.mutate(); }}>
        <div className="rs-editor-main">
        <Card className="space-y-3">
          <label className="block text-sm">{t("pk.titleEn")}
            <input className={input} value={form.titleEn} onChange={(e) => set({ titleEn: e.target.value })} maxLength={100} disabled={!editable} aria-invalid={!!err("titleEn")} />
          </label>
          <label className="block text-sm">{t("pk.description")}
            <textarea className={`${input} min-h-24 py-2`} value={form.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} disabled={!editable} />
          </label>
          <label className="block max-w-xs text-sm">{t("pk.discount")}
            <input className={input} type="number" min={0} max={PACKAGE_LIMITS.maxDiscountBps / 100} step="0.5" value={form.discountPct} onChange={(e) => set({ discountPct: e.target.value })} disabled={!editable} aria-describedby="disc-hint" />
            <span id="disc-hint" className="text-xs text-muted">{t("pk.discountHint")}</span>
          </label>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">{t("pk.items")}</h2>
          <p className="text-xs text-muted">{t("pk.sameBranch")}</p>
          {err("items") && <p className="text-sm text-danger">{err("items")}</p>}
          <ul className="space-y-2">
            {items.map((it, i) => {
              const l = branchListings.find((x) => x.id === it.listingId) ?? p.items.find((x) => x.listingId === it.listingId)?.listing;
              return (
                <li key={it.listingId} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
                  <span className="min-w-40 flex-1 text-sm font-medium">{l?.titleEn ?? it.listingId}</span>
                  {l && l.status !== "PUBLISHED" && <StatusBadge status={l.status} />}
                  <label className="flex items-center gap-1 text-sm">{t("pk.qty")}
                    <input type="number" min={1} max={50} value={it.quantity} disabled={!editable}
                      onChange={(e) => setItem(i, { quantity: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })}
                      className="min-h-11 w-20 rounded-md border border-line bg-surface px-2" />
                  </label>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="size-5" checked={it.optional} disabled={!editable} onChange={(e) => setItem(i, { optional: e.target.checked })} />
                    {t("pk.optional")}
                  </label>
                  {editable && <Button type="button" variant="ghost" onClick={() => { setItems(items.filter((_, j) => j !== i)); setDirty(true); }}>{t("pk.remove")}</Button>}
                </li>
              );
            })}
          </ul>
          {editable && unused.length > 0 && items.length < PACKAGE_LIMITS.itemsMax && (
            <label className="block max-w-md text-sm">{t("pk.addItem")}
              <select className={input} value="" onChange={(e) => { if (e.target.value) { setItems([...items, { listingId: e.target.value, quantity: 1, optional: false }]); setDirty(true); } }}>
                <option value="">{t("pk.chooseItem")}</option>
                {unused.map((l) => <option key={l.id} value={l.id}>{l.titleEn}{l.status !== "PUBLISHED" ? ` (${t(`st.${l.status}` as never)})` : ""}</option>)}
              </select>
            </label>
          )}
        </Card>

        </div>
        <div className="rs-editor-aside">
        <Card className="rs-editor-summary space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t("pk.preview")}</h2>
            <label className="flex items-center gap-2 text-sm">{t("pk.previewFor")}
              <select className="min-h-11 rounded-md border border-line bg-surface px-2" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                {PREVIEW.map((m) => <option key={m} value={m}>{m % 1440 ? fmt(t("pk.hours"), { n: m / 60 }) : fmt(t("pk.days"), { n: m / 1440 })}</option>)}
              </select>
            </label>
          </div>
          {preview && (
            <dl className="space-y-2 text-sm">
              {preview.lines.map((l) => (
                <div key={l.listingId} className="flex justify-between gap-3">
                  <dt>{l.quantity} × {branchListings.find((x) => x.id === l.listingId)?.titleEn}</dt><dd dir="ltr">{money(l.rent)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-line pt-1"><dt>{t("pk.rent")}</dt><dd dir="ltr">{money(preview.rent)}</dd></div>
              <div className="flex justify-between gap-3"><dt>{t("pk.discountLine")}</dt><dd dir="ltr">− {money(preview.discount)}</dd></div>
              <div className="flex justify-between gap-3 font-semibold"><dt>{t("pk.afterDiscount")}</dt><dd dir="ltr">{money(preview.rentAfterDiscount)}</dd></div>
              <div className="flex justify-between gap-3"><dt>{t("pk.deposit")}</dt><dd dir="ltr">{money(preview.deposit)}</dd></div>
            </dl>
          )}
          {!!preview?.missingRate.length && <p className="text-sm text-pending">{t("pk.noRate")}</p>}
          {preview && <p className="text-xs text-muted">{t("pk.requiredOnly")}</p>}
        </Card>

        {editable && (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending || !dirty}>{t("common.save")}</Button>
            {(p.status === "DRAFT" || p.status === "PAUSED") && (
              <Button type="button" variant="ghost" disabled={act.isPending || dirty} title={dirty ? t("pk.unsaved") : undefined} onClick={() => act.mutate("publish")}>{t("pk.publish")}</Button>
            )}
            {p.status === "PUBLISHED" && <Button type="button" variant="ghost" disabled={act.isPending} onClick={() => act.mutate("pause")}>{t("pk.pause")}</Button>}
            <Button type="button" variant="ghost" disabled={act.isPending} onClick={() => act.mutate("archive")}>{t("pk.archive")}</Button>
          </div>
        )}
        {dirty && <p className="text-xs text-muted">{t("pk.unsaved")}</p>}
        </div>
      </form>
    </div>
  );
}
