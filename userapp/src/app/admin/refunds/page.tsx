"use client";
import { Receipt as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { money, pkTime, postIdem } from "@/lib/owner";
import type { MessageKey } from "@/i18n/messages";

type RefundRow = { id: string; reference: string; purpose: string; amount: number; status: string; attempts: number; lastError: string | null; createdAt: string };
const TABS = ["FAILED", "PENDING", "SUCCEEDED"] as const;

export default function RefundsPage() {
  return <Refunds />;
}

/** Finance queue (U14): refunds that kept failing. A retry reuses the same provider key, so it can't pay twice. */
function Refunds() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]>("FAILED");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["refunds", tab], queryFn: () => api<{ items: RefundRow[] }>(`/finance/refunds?status=${tab}`) });

  const retry = async (id: string) => {
    setBusy(id);
    setErr(null);
    try {
      await postIdem(`/finance/refunds/${id}/retry`, crypto.randomUUID());
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["refunds"] });
    }
  };

  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("rf.title")}</WorkspaceHeading><p>{t("rf.subtitle")}</p></div>
      </header>
      <div role="tablist" className="rs-admin-review-tabs">
        {TABS.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`min-h-11 px-5 text-sm ${tab === x ? "rs-admin-review-tab-active" : "text-muted"}`}>
            {t(`rf.${x}` as MessageKey)}
          </button>
        ))}
      </div>
      {err && <Alert tone="error">{err}</Alert>}
      {q.isError && <Alert tone="error">{q.error.message}</Alert>}
      {q.data?.items.length === 0 && <Card className="rs-queue-empty"><HeadingIcon size={26} strokeWidth={1.5} aria-hidden /><p>{t("rf.none")}</p></Card>}
      <ul className="rs-queue-grid">
        {q.data?.items.map((r) => (
          <li key={r.id}>
            <Card className="rs-queue-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><p className="font-semibold text-primary" dir="ltr">{r.reference}</p><p>{r.purpose}</p></div>
                <strong className="text-lg" dir="ltr">{money(r.amount)}</strong>
              </div>
              <p className="text-muted">{pkTime(r.createdAt)} · {t("rf.attempts")}: {r.attempts}</p>
              {r.lastError && <p className="rs-queue-error">{t("rf.error")}: {r.lastError}</p>}
              {r.status === "FAILED" && <Button disabled={busy === r.id} onClick={() => retry(r.id)}>{t("rf.retry")}</Button>}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
