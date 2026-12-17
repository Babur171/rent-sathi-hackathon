"use client";
import { useI18n } from "../i18n-provider";
import { Pill } from "../ui";
import type { MessageKey } from "@/i18n/messages";
import { BOOKING_STYLE, STATUS_STYLE } from "@/lib/owner";

/** Status is always shown as text, never by colour alone. */
export function StatusBadge({ status, prefix = "st" }: { status: string; prefix?: "st" | "approval" | "bs" }) {
  const { t } = useI18n();
  return <Pill className={(prefix === "bs" ? BOOKING_STYLE : STATUS_STYLE)[status]}>{t(`${prefix}.${status}` as MessageKey)}</Pill>;
}
