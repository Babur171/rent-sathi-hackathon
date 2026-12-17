"use client";
import { SlidersHorizontal as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card, Field, inputStyles, PageLoading, Pill } from "@/components/ui";
import { api, ApiRequestError } from "@/lib/api";
import { fmt, useOrg, type Org } from "@/lib/owner";
import { HALF_HOURS, pkToday, send, WEEKDAYS, type BranchSettings, type Hours, type StaffRow } from "@/lib/ops";
import type { MessageKey } from "@/i18n/messages";

export default function SettingsPage() {
  return <Settings />;
}

const errText = (e: unknown) => (e instanceof ApiRequestError ? Object.values(e.body?.fieldErrors ?? {}).flat()[0] ?? e.message : e instanceof Error ? e.message : String(e));

function Settings() {
  const { t } = useI18n();
  const { org, isPending } = useOrg();
  const [branchId, setBranchId] = useState("");
  useEffect(() => {
    if (org && !branchId) setBranchId(org.branches[0]?.id ?? "");
  }, [org, branchId]);
  if (isPending) return <PageLoading label={t("common.loading")} />;
  if (!org) return <Alert>{t("home.noOrgs")}</Alert>;
  const isOwner = org.role === "OWNER";

  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("set.title")}</WorkspaceHeading><p>{org.name}</p></div>
        {org.branches.length > 1 && (
          <select aria-label={t("ov.branch")} className="min-h-11 max-w-full rounded-full border border-line bg-surface px-4 text-sm font-semibold" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
            {org.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </header>
      {!isOwner && <Alert>{t("set.ownerOnly")}</Alert>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="grid min-w-0 gap-5" aria-label={t("set.hours")}>
          {branchId && <BranchPanel key={branchId} branchId={branchId} canEdit={isOwner} />}
        </section>
        {isOwner && <aside className="grid min-w-0 gap-5">
          <StaffPanel org={org} />
          <PayoutPanel orgId={org.id} />
        </aside>}
      </div>
    </div>
  );
}

function BranchPanel({ branchId, canEdit }: { branchId: string; canEdit: boolean }) {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["branch-settings", branchId], queryFn: () => api<BranchSettings>(`/owner/branches/${branchId}/settings`) });
  const [hours, setHours] = useState<Hours | null>(null);
  const [radius, setRadius] = useState(10);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (q.data) {
      setHours(q.data.openingHours);
      setRadius(q.data.serviceRadiusKm);
    }
  }, [q.data]);
  if (q.isError) return <Alert tone="error">{q.error.message}</Alert>;
  if (!q.data || !hours) return <PageLoading label={t("common.loading")} />;
  const alwaysOpen = Object.keys(hours).length === 0;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fn();
      if (ok) setMsg({ tone: "success", text: ok });
      await q.refetch();
      return r;
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
    } finally {
      setBusy(false);
    }
  };
  const setDayHours = (d: (typeof WEEKDAYS)[number], v: { open: string; close: string } | null) => setHours({ ...hours, [d]: v });

  return (
    <>
      <Card className="space-y-4">
        <div>
          <h2 className="font-bold">{t("set.hours")}</h2>
          <p className="text-sm text-muted">{t("set.hoursHint")}</p>
        </div>
        <fieldset disabled={!canEdit || busy} className="space-y-3">
          <label className="rs-choice text-sm font-semibold">
            <input type="checkbox" checked={alwaysOpen}
              onChange={(e) => setHours(e.target.checked ? {} : Object.fromEntries(WEEKDAYS.map((d) => [d, { open: "09:00", close: "20:00" }])))} />
            {t("set.alwaysOpen")}
          </label>
          {!alwaysOpen && (
            <ul className="divide-y divide-line text-sm">
              {WEEKDAYS.map((d) => {
                  const h = hours[d] ?? null;
                  return (
                    <li key={d} className="grid grid-cols-2 items-center gap-2 py-2.5 sm:grid-cols-[1.1fr_1fr_1fr_1fr]">
                      <span className="block font-semibold">{t(`day.${d}` as MessageKey)}</span>
                      <div>
                        <label className="flex min-h-11 items-center gap-2">
                          <input type="checkbox" className="size-5" checked={!h} onChange={(e) => setDayHours(d, e.target.checked ? null : { open: "09:00", close: "20:00" })} />
                          {t("set.closed")}
                        </label>
                      </div>
                      {h && (
                        <>
                          <div>
                            <select aria-label={`${t(`day.${d}` as MessageKey)} ${t("set.opens")}`} className="min-h-11 w-full rounded-xl border border-line bg-surface px-3" value={h.open} onChange={(e) => setDayHours(d, { ...h, open: e.target.value })}>
                              {HALF_HOURS.map((x) => <option key={x}>{x}</option>)}
                            </select>
                          </div>
                          <div>
                            <select aria-label={`${t(`day.${d}` as MessageKey)} ${t("set.closes")}`} className="min-h-11 w-full rounded-xl border border-line bg-surface px-3" value={h.close} onChange={(e) => setDayHours(d, { ...h, close: e.target.value })}>
                              {HALF_HOURS.map((x) => <option key={x}>{x}</option>)}
                            </select>
                          </div>
                        </>
                      )}
                    </li>
                  );
              })}
            </ul>
          )}
          <div className="max-w-48">
            <Field label={t("set.radius")} name="radius" type="number" min={1} max={100} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
          </div>
          {canEdit && (
            <Button onClick={() => run(() => send(`/owner/branches/${branchId}/settings`, "PUT", {
              openingHours: Object.fromEntries(WEEKDAYS.map((d) => [d, hours[d] ?? null]).filter(() => !alwaysOpen)),
              serviceRadiusKm: radius, version: q.data!.version,
            }), t("set.saved"))}>{t("set.save")}</Button>
          )}
        </fieldset>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      </Card>

      <Card className="space-y-4">
        <div>
          <h2 className="font-bold">{t("set.closures")}</h2>
          <p className="text-sm text-muted">{t("set.closuresHint")}</p>
        </div>
        {q.data.closures.length === 0 && <p className="text-sm text-muted">{t("set.noClosures")}</p>}
        <ul className="divide-y divide-line text-sm">
          {q.data.closures.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 py-2">
              <span dir="ltr">{c.date}{c.reason && <span className="text-muted"> · {c.reason}</span>}</span>
              {canEdit && <Button variant="ghost" disabled={busy} onClick={() => run(() => send(`/owner/branches/${branchId}/closures/${c.id}`, "DELETE"))}>{t("set.remove")}</Button>}
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="grid items-end gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block font-semibold">{t("set.date")}</span>
              <input type="date" min={pkToday()} className={inputStyles} value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="block font-semibold">{t("set.reason")}</span>
              <input className={inputStyles} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <Button className="justify-self-start" disabled={busy || !day} onClick={async () => {
              const r = await run(() => send<{ affectedBookings: { reference: string }[] }>(`/owner/branches/${branchId}/closures`, "POST", { date: day, ...(reason.trim() ? { reason: reason.trim() } : {}) })) as { affectedBookings: { reference: string }[] } | undefined;
              if (r) {
                setDay("");
                setReason("");
                if (r.affectedBookings.length) setMsg({ tone: "error", text: fmt(t("set.affected"), { refs: r.affectedBookings.map((b) => b.reference).join(", ") }) });
              }
            }}>{t("set.addClosure")}</Button>
          </div>
        )}
      </Card>
    </>
  );
}

function StaffPanel({ org }: { org: Org }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["staff", org.id], queryFn: () => api<{ items: StaffRow[] }>(`/owner/organizations/${org.id}/staff`) });
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, string[]>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ["staff", org.id] });
      return true;
    } catch (e) {
      setErr(errText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const branchBoxes = (value: string[], onChange: (v: string[]) => void, prefix: string) => (
    <div className="flex flex-wrap gap-3">
      {org.branches.map((b) => (
        <label key={b.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" name={`${prefix}-${b.id}`} checked={value.includes(b.id)} onChange={() => onChange(toggle(value, b.id))} />
          {b.name}
        </label>
      ))}
    </div>
  );

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-bold">{t("set.staff")}</h2>
        <p className="text-sm text-muted">{t("set.staffHint")}</p>
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      <ul className="divide-y divide-line">
        {q.data?.items.map((m) => (
          <li key={m.id} className="space-y-2 py-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0"><span className="block font-semibold">{m.name}</span><span className="block truncate text-muted" dir="ltr">{m.email}</span></p>
              {m.role === "OWNER" && <Pill className="bg-accent text-primary">{t("set.owner")}</Pill>}
            </div>
            {m.role === "BRANCH_STAFF" && (
              <div className="flex flex-wrap items-center gap-3">
                {branchBoxes(edits[m.id] ?? m.branchIds, (v) => setEdits({ ...edits, [m.id]: v }), m.id)}
                {edits[m.id] && <Button variant="ghost" disabled={busy || !edits[m.id]!.length} onClick={async () => {
                  if (await run(() => send(`/owner/organizations/${org.id}/staff/${m.id}`, "PATCH", { branchIds: edits[m.id] }))) setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== m.id)));
                }}>{t("set.saveScope")}</Button>}
                <Button variant="ghost" className="text-danger" disabled={busy} onClick={() => run(() => send(`/owner/organizations/${org.id}/staff/${m.id}`, "DELETE"))}>{t("set.remove")}</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t border-line pt-4">
        <Field label={t("set.email")} name="staff-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <p className="text-sm font-semibold">{t("set.branches")}</p>
        {branchBoxes(picked, setPicked, "new")}
        <Button disabled={busy || !email.includes("@") || !picked.length} onClick={async () => {
          if (await run(() => send(`/owner/organizations/${org.id}/staff`, "POST", { email: email.trim(), branchIds: picked }))) {
            setEmail("");
            setPicked([]);
          }
        }}>{t("set.addStaff")}</Button>
      </div>
    </Card>
  );
}

function PayoutPanel({ orgId }: { orgId: string }) {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["payout-account", orgId], queryFn: () => api<{ accountTitle: string; bankName: string; last4: string } | null>(`/owner/organizations/${orgId}/payout-account`) });
  const [form, setForm] = useState({ accountTitle: "", bankName: "", iban: "", password: "" });
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await send(`/owner/organizations/${orgId}/payout-account`, "PUT", form);
      setForm({ accountTitle: "", bankName: "", iban: "", password: "" });
      setMsg({ tone: "success", text: t("set.saved") });
      await q.refetch();
    } catch (e) {
      setMsg({ tone: "error", text: errText(e) });
      setForm((f) => ({ ...f, password: "" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-bold">{t("set.payout")}</h2>
        <p className="text-sm text-muted">{t("set.payoutHint")}</p>
      </div>
      <p className="rounded-xl bg-canvas px-4 py-3 text-sm font-semibold">{q.data ? fmt(t("set.current"), { bank: q.data.bankName, last4: q.data.last4 }) : q.data === null ? t("set.noAcct") : t("common.loading")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("set.acctTitle")} name="accountTitle" value={form.accountTitle} onChange={set("accountTitle")} />
        <Field label={t("set.bank")} name="bankName" value={form.bankName} onChange={set("bankName")} />
        <Field label={t("set.iban")} name="iban" dir="ltr" placeholder="PK36 SCBL 0000 0011 2345 6702" autoComplete="off" value={form.iban} onChange={set("iban")} />
        <Field label={t("set.password")} name="password" type="password" autoComplete="current-password" value={form.password} onChange={set("password")} />
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <Button disabled={busy || !form.iban || !form.password || !form.accountTitle || !form.bankName} onClick={save}>{t("set.saveAcct")}</Button>
    </Card>
  );
}
