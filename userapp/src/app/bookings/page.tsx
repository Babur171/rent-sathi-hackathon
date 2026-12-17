"use client";
import { useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { statusKey, STATUS_TONE, type BookingRow } from "@/lib/booking";
import { money, pkDateTime } from "@/lib/format";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, PageHead, SignInPrompt } from "@/components/page-head";
import { Alert, Button } from "@/components/ui";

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

  if (me.data === null) return <SignInPrompt icon={Package} title={t("bk.title")} text={t("account.signedOut")} next="/bookings" />;
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="rs-bookings-page space-y-5">
      <PageHead icon={Package} title={t("bk.title")}>{rows.length > 0 && <span className="rs-view-count">{rows.length}{q.hasNextPage && "+"}</span>}</PageHead>
      <div role="tablist" className="flex gap-1">
        {TABS.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}
            className={`min-h-11 whitespace-nowrap px-4 text-sm ${tab === x ? "font-semibold" : "text-muted"}`}>
            {t(`bk.tab.${x}` as MessageKey)}
          </button>
        ))}
      </div>
      {q.isError && <Alert tone="error">{t("search.error")}</Alert>}
      {q.isLoading && <p className="text-muted">{t("common.loading")}</p>}
      {q.isSuccess && rows.length === 0 && <EmptyState icon={Package} text={t("bk.empty")} href="/search" action={t("bk.browse")} />}
      <ul className="rs-bookings-grid">
        {rows.map((b) => (
          <li key={b.id}>
            <Link href={`/bookings/${b.id}`} className="rs-booking-card block h-full rounded-2xl border border-line bg-surface p-5 hover:border-primary">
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
