"use client";
import { useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { statusKey, STATUS_TONE, type BookingRow } from "@/lib/booking";
import { money, PK_TZ, pkDateTime } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, PageHead, SignInPrompt } from "@/components/page-head";
import { Alert, Button, PageLoading, Pill } from "@/components/ui";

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
    <div className="space-y-6">
      <PageHead title={t("bk.title")}>
        <div role="tablist" aria-label={t("bk.title")} className="rs-tabs">
          {TABS.map((x) => <button key={x} type="button" role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{t(`bk.tab.${x}`)}</button>)}
        </div>
      </PageHead>
      {q.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => q.refetch()}>{t("common.retry")}</Button></Alert>}
      {q.isLoading && <PageLoading label={t("common.loading")} />}
      {q.isSuccess && rows.length === 0 && <EmptyState icon={Package} text={t("bk.empty")} href="/search" action={t("bk.browse")} />}
      <ul className="grid gap-3">
        {rows.map((b) => (
          <li key={b.id}>
            <Link href={`/bookings/${b.id}`} className="rs-panel grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 transition-shadow hover:shadow-lift sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-5">
              <DateTile at={b.startAt} />
              <div className="min-w-0">
                <p className="font-heading font-bold wrap-anywhere">{b.title}</p>
                <p className="text-sm text-muted">{b.supplier} · {b.area}, {b.city}</p>
                <p className="mt-1 text-sm">{pkDateTime(b.startAt)} → {pkDateTime(b.endAt)}</p>
              </div>
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 sm:col-span-1 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                <Pill className={STATUS_TONE[b.status]}>{t(statusKey(b.status))}</Pill>
                <p className="font-bold"><bdi>{money(b.totalDue)}</bdi></p>
                <p className="text-xs text-muted">{b.paymentMethod === "ON_PICKUP" && `${t("pm.ON_PICKUP")} · `}<bdi>{b.reference}</bdi></p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {q.hasNextPage && <div className="text-center"><Button variant="ghost" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>{t("bk.more")}</Button></div>}
    </div>
  );
}

/** Calendar-style tile with the start day, in Pakistan time. */
function DateTile({ at }: { at: string }) {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PK", { timeZone: PK_TZ, ...options }).format(new Date(at));
  return (
    <span aria-hidden className="grid w-14 place-items-center self-start rounded-xl bg-accent py-2 text-primary sm:self-center">
      <span className="text-xs font-semibold">{part({ month: "short" })}</span>
      <span className="font-heading text-2xl leading-tight font-extrabold">{part({ day: "numeric" })}</span>
    </span>
  );
}
