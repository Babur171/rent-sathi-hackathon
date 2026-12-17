"use client";
import { MessagesSquare as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { Photos } from "@/components/workspace/custody";
import { api, ApiRequestError } from "@/lib/api";
import { fmt, money, pkTime, postIdem } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

type Item = {
  id: string; status: "OPEN" | "RESOLVED"; reason: string; requestedAmount: number; heldAmount: number; excessAmount: number;
  awardedAmount: number | null; resolution: string | null; decisionReason: string | null; responseDeadline: string; createdAt: string;
  booking: { id: string; reference: string; deposit: number; supplier: string; renter: string };
  responses: { role: string; message: string; at: string }[];
  evidenceIds: string[];
  inspections: { unitId: string; stage: string; condition: string; accessoriesExpected: number; accessoriesCounted: number; notes: string | null; renterNote: string | null; evidenceIds: string[] }[];
};

export default function DisputesPage() {
  return <Disputes />;
}

/** Disputed returns: before/after checklists and photos side by side, then an itemized, audited decision. */
function Disputes() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"OPEN" | "RESOLVED">("OPEN");
  const q = useQuery({ queryKey: ["admin-disputes", tab], queryFn: () => api<{ items: Item[] }>(`/admin/disputes?status=${tab}`) });
  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("dsp.title")}</WorkspaceHeading><p>{t("dsp.subtitle")}</p></div>
      </header>
      <div role="tablist" className="rs-admin-review-tabs">
        {(["OPEN", "RESOLVED"] as const).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`min-h-11 px-5 text-sm ${tab === x ? "rs-admin-review-tab-active" : "text-muted"}`}>{t(`dsp.${x}` as MessageKey)}</button>
        ))}
      </div>
      {q.isError && <Alert tone="error">{q.error.message}</Alert>}
      {q.data?.items.length === 0 && <Card className="rs-queue-empty"><HeadingIcon size={26} strokeWidth={1.5} aria-hidden /><p>{t("dsp.none")}</p></Card>}
      {q.data?.items.map((d) => <DisputeItem key={d.id} d={d} />)}
    </div>
  );
}

function DisputeItem({ d }: { d: Item }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [award, setAward] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const paisa = Math.round(Number(award) * 100);

  const decide = async () => {
    setBusy(true);
    setErr(null);
    try {
      await postIdem(`/admin/disputes/${d.id}/resolve`, crypto.randomUUID(), { awardedAmount: paisa, reason: reason.trim() });
      qc.invalidateQueries({ queryKey: ["admin-disputes"] });
    } catch (e) {
      setErr(e instanceof ApiRequestError ? Object.values(e.body?.fieldErrors ?? {})[0]?.[0] ?? e.body?.message ?? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="rs-dispute">
      <header className="rs-dispute-head">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary" dir="ltr">{d.booking.reference}</p>
          <h2>{d.booking.supplier} → {d.booking.renter}</h2>
        </div>
        <p className="text-sm text-muted">{fmt(t("dsp.deadline"), { when: pkTime(d.responseDeadline) })}</p>
      </header>
      <div className="rs-dispute-layout">
      <div className="rs-dispute-evidence">
      <p>{d.reason}</p>
      <Photos ids={d.evidenceIds} />
      <div className="rs-dispute-inspections">
        {d.inspections.map((i) => (
          <div key={`${i.unitId}-${i.stage}`} className="space-y-1 rounded-xl border border-line p-3 text-sm">
            <p className="font-medium">{t(`cu.stage.${i.stage}` as MessageKey)} · {t(`cu.cond.${i.condition}` as MessageKey)} · {fmt(t("cu.accessoriesCount"), { n: i.accessoriesCounted, of: i.accessoriesExpected })}</p>
            {i.notes && <p className="text-muted">{i.notes}</p>}
            {i.renterNote && <p className="text-pending">{t("cu.renterNote")}: {i.renterNote}</p>}
            <Photos ids={i.evidenceIds} />
          </div>
        ))}
      </div>
      {d.responses.map((r, i) => <p key={i} className="rs-dispute-response"><span className="font-medium">{r.role}:</span> {r.message} <span className="text-muted">{pkTime(r.at)}</span></p>)}
      </div>
      <div className="rs-dispute-decision">
      <p className="font-medium">{fmt(t("cu.claimAmounts"), { req: money(d.requestedAmount), held: money(d.heldAmount) })}{d.excessAmount > 0 && ` · ${fmt(t("cu.claimExcessRecorded"), { amount: money(d.excessAmount) })}`}</p>
      {d.status === "RESOLVED" ? (
        <Alert tone="success">{fmt(t("cu.claimDecided"), { award: money(d.awardedAmount ?? 0) })} ({d.resolution}) {d.decisionReason}</Alert>
      ) : (
        <div className="grid gap-3">
          <label className="text-sm">
            <span className="block font-medium">{t("dsp.award")}</span>
            <input type="number" min={0} max={d.heldAmount / 100} className="min-h-11 w-full rounded-md border border-line bg-surface px-2" value={award} onChange={(e) => setAward(e.target.value)} />
          </label>
          <label className="text-sm">
            <span className="block font-medium">{t("dsp.reason")}</span>
            <input className="min-h-11 w-full rounded-md border border-line bg-surface px-2" maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <Button disabled={busy || award === "" || paisa < 0 || paisa > d.heldAmount || reason.trim().length < 10} onClick={decide}>{t("dsp.decide")}</Button>
        </div>
      )}
      {err && <Alert tone="error">{err}</Alert>}
      </div>
      </div>
    </Card>
  );
}
