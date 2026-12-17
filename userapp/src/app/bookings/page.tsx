"use client";
import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { statusKey, STATUS_TONE, type BookingRow } from "@/lib/booking";
import { money, pkDateTime } from "@/lib/format";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";

const TABS = ["upcoming", "active", "past", "cancelled"] as const;

export default function BookingsPage() {
  const { t } = useI18n();
  const me = useMe();
  const [tab, setTab] = useState<(typeof TABS)[number]>("upcoming");
  const q = useInfiniteQuery({
    queryKey: ["bookings", tab],
    enabled: !!me.data,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api<{ items: BookingRow[]; nextCursor: string | null }>(`/bookings?tab=${tab}${pageParam ? `&cursor=${pageParam}` : ""}`),
    getNextPageParam: (p) => p.nextCursor,
  });

  if (me.data === null) {
    return (
      <Card className="mx-auto max-w-md space-y-3 text-center">
        <h1 className="rs-title">{t("bk.title")}</h1>
        <p>{t("co.signIn")}</p>
        <Link href="/auth?next=/bookings" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("common.signIn")}</Link>
      </Card>
    );
  }
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="rs-title text-2xl font-semibold">{t("bk.title")}</h1>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`min-h-11 whitespace-nowrap px-4 ${tab === x ? "border-b-2 border-primary font-semibold text-primary" : "text-muted"}`}>
            {t(`bk.tab.${x}` as MessageKey)}
          </button>
        ))}
      </div>
      {q.isError && <Alert tone="error">{t("search.error")}</Alert>}
      {q.isLoading && <p className="text-muted">{t("common.loading")}</p>}
      {q.isSuccess && rows.length === 0 && (
        <Card className="space-y-3 text-center">
          <p className="text-muted">{t("bk.empty")}</p>
          <Link href="/search" className="inline-flex min-h-11 items-center rounded-md border border-line px-4">{t("bk.browse")}</Link>
        </Card>
      )}
      <ul className="space-y-3">
        {rows.map((b) => (
          <li key={b.id}>
            <Link href={`/bookings/${b.id}`} className="block rounded-lg border border-line bg-surface p-4 hover:border-primary">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{b.title}</p>
                  <p className="text-sm text-muted">{b.supplier} · {b.area}, {b.city}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[b.status]}`}>{t(statusKey(b.status))}</span>
              </div>
              <p className="mt-2 text-sm">{pkDateTime(b.startAt)} → {pkDateTime(b.endAt)}</p>
              <p className="text-sm text-muted"><span dir="ltr">{b.reference}</span> · <span dir="ltr">{money(b.totalDue)}</span></p>
            </Link>
          </li>
        ))}
      </ul>
      {q.hasNextPage && <Button variant="ghost" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>{t("bk.more")}</Button>}
    </div>
  );
}
