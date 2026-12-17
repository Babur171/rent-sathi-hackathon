"use client";
import { Activity as HeadingIcon } from "lucide-react";
import { WorkspaceHeading } from "@/components/workspace/workspace-heading";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { OpsStatus } from "@/components/workspace/ops-status";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";
import { api } from "@/lib/api";
import { pkTime } from "@/lib/owner";
import { send } from "@/lib/ops";

type Job = { id: string; topic: string; state: string; attempts: number; lastError: string | null; updatedAt: string };

export default function JobsPage() {
  return <Jobs />;
}

/** Admin: background jobs that failed after their retries. Payloads stay on the server. */
function Jobs() {
  const { t } = useI18n();
  const [err, setErr] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["jobs"], queryFn: () => api<{ items: Job[] }>("/admin/jobs?state=FAILED") });
  const replay = async (id: string) => {
    setErr(null);
    try {
      await send(`/admin/jobs/${id}/replay`, "POST");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      q.refetch();
    }
  };
  return (
    <div className="rs-page space-y-5">
      <header className="rs-page-head">
        <div><WorkspaceHeading icon={HeadingIcon}>{t("jobs.title")}</WorkspaceHeading><p>{t("jobs.subtitle")}</p></div>
        <OpsStatus />
      </header>
      {err && <Alert tone="error">{err}</Alert>}
      {q.isError && <Alert tone="error">{q.error.message}</Alert>}
      {q.data?.items.length === 0 && <Card className="rs-queue-empty"><HeadingIcon size={26} strokeWidth={1.5} aria-hidden /><p>{t("jobs.none")}</p></Card>}
      <ul className="rs-queue-grid">
        {q.data?.items.map((j) => (
          <li key={j.id}>
            <Card className="rs-queue-card">
              <p className="text-base font-semibold" dir="ltr">{j.topic}</p>
              <p className="text-muted">{pkTime(j.updatedAt)} · {t("jobs.attempts")}: {j.attempts}</p>
              {j.lastError && <p className="rs-queue-error" dir="ltr">{j.lastError}</p>}
              <Button onClick={() => replay(j.id)}>{t("jobs.replay")}</Button>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
