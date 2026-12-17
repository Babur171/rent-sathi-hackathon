"use client";
// System status for platform staff: the same check uptime monitors use (GET /admin/ops).
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { pkTime } from "@/lib/owner";
import { useI18n } from "../i18n-provider";
import { Card, Pill } from "../ui";

type Ops = {
  status: "ok" | "warning" | "critical";
  release: string;
  paymentProvider: string;
  worker: { status: string; lastTickAt: string | null };
  alerts: { kind: string; severity: "warning" | "critical"; message: string }[];
};

const TONE = { ok: "bg-success-bg text-success", warning: "bg-pending-bg text-pending", critical: "bg-danger-bg text-danger" } as const;

export function OpsStatus() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ["ops"], queryFn: () => api<Ops>("/admin/ops"), refetchInterval: 30_000 });
  if (!q.data) return null;
  const d = q.data;
  return (
    <Card className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t("ops.title")}</h2>
        <Pill className={TONE[d.status]}>{t(`ops.${d.status}`)}</Pill>
      </div>
      <p className="text-muted">
        {t("ops.worker")}: {d.worker.status === "ok" ? t("ops.ok") : d.worker.status.replace(/_/g, " ")}
        {d.worker.lastTickAt && ` · ${pkTime(d.worker.lastTickAt)}`} · {t("ops.release")} <span dir="ltr">{d.release}</span>
        {d.paymentProvider === "simulator" && ` · ${t("ops.simulator")}`}
      </p>
      {d.alerts.length > 0 && (
        <ul className="space-y-2">
          {d.alerts.map((a) => <li key={a.kind} className={`rounded-xl px-3.5 py-2.5 font-medium ${TONE[a.severity]}`}>{a.message}</li>)}
        </ul>
      )}
    </Card>
  );
}
