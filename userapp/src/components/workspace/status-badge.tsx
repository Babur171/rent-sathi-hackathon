"use client";
import { useI18n } from "../i18n-provider";
import type { MessageKey } from "@/i18n/messages";
import { STATUS_STYLE } from "@/lib/owner";

/** Status is always shown as text, never by colour alone. */
export function StatusBadge({ status, prefix = "st" }: { status: string; prefix?: "st" | "approval" }) {
  const { t } = useI18n();
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}>
      {t(`${prefix}.${status}` as MessageKey)}
    </span>
  );
}
