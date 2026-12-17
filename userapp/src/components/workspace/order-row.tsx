"use client";
import Link from "next/link";
import { money, pkTime } from "@/lib/owner";
import type { PaymentMethod } from "@/lib/booking";
import { useI18n } from "../i18n-provider";
import { StatusBadge } from "./status-badge";

export type Order = {
  id: string; reference: string; status: string; startAt: string; endAt: string; total: number; deposit: number; paymentMethod: PaymentMethod;
  outbound: string; returnMethod: string; renter: string; branch: string; title: string;
};

/** One booking in the owner's lists: what, who, when, and how it is paid. */
export function OrderRow({ order }: { order: Order }) {
  const { t } = useI18n();
  return (
    <Link href={`/owner/orders/${order.id}`} className="group grid gap-x-5 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="font-heading font-bold wrap-anywhere group-hover:text-primary" dir="auto">{order.title}</p>
        <p className="text-sm wrap-anywhere text-muted">{order.renter} · {order.branch}</p>
        <p className="mt-0.5 text-sm"><bdi>{pkTime(order.startAt)}</bdi> – <bdi>{pkTime(order.endAt)}</bdi></p>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-col sm:items-end">
        <StatusBadge status={order.status} prefix="bs" />
        <p className="font-bold"><bdi>{money(order.total)}</bdi></p>
        <p className="text-xs text-muted">{order.paymentMethod === "ON_PICKUP" && `${t("pm.ON_PICKUP")} · `}<bdi>{order.reference}</bdi></p>
      </div>
    </Link>
  );
}
