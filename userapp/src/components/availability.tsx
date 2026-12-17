"use client";
import { useState } from "react";
import Link from "next/link";
import { checkoutHref } from "@/lib/booking";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fmt, money, pkDateTime } from "@/lib/format";
import { useCompare } from "@/lib/compare";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "./i18n-provider";
import { Alert, Button, Card } from "./ui";
import { defaultWin, WindowPicker, winQuery, winRange, type Win } from "./window-picker";

type ListingAvailability = {
  freeUnits: number;
  quote: { method: string; rent: number; deposit: number; deliveryFee: number | null } | null;
};

export const methodKey = (m: string) => `price.method.${m}` as MessageKey;

/** Checks free units and the server-computed price for a chosen time. Nothing is reserved. */
export function AvailabilityCheck({ slug, initialWindow, onWindowChange }: { slug: string; initialWindow?: Win; onWindowChange?: (window: Win) => void }) {
  const range = (w: Win) => winRange(w);
  const { t, locale } = useI18n();
  const [win, setWin] = useState<Win>(initialWindow ?? defaultWin);
  const [asked, setAsked] = useState<string | null>(() => initialWindow ? winQuery(initialWindow) : null);
  const q = useQuery({
    queryKey: ["availability", slug, asked],
    enabled: asked !== null,
    queryFn: () => api<ListingAvailability>(`/listings/${encodeURIComponent(slug)}/availability?${asked}`),
  });
  const { end } = winRange(win);
  return (
    <Card className="space-y-3">
      <WindowPicker value={win} onChange={(w) => { setWin(w); setAsked(null); onWindowChange?.(w); }} />
      <p className="text-xs text-muted">{t("when.returns")}: {pkDateTime(end, locale)}</p>
      <Button variant="ghost" className="w-full" onClick={() => { const query = winQuery(win); if (asked === query) void q.refetch(); else setAsked(query); }}>{t("when.check")}</Button>
      {q.isFetching && <p className="text-sm text-muted">{t("common.loading")}</p>}
      {q.isError && <Alert tone="error">{t("search.error")}</Alert>}
      {q.data && !q.isFetching && (
        q.data.freeUnits === 0 ? <Alert tone="pending">{t("when.none")}</Alert> : (
          <div className="space-y-1 text-sm" aria-live="polite">
            <p className="font-medium text-success">{fmt(t("when.free"), { n: q.data.freeUnits })}</p>
            {q.data.quote && (
              <dl className="space-y-1">
                <Row label={`${t("price.rent")} (${t(methodKey(q.data.quote.method))})`} value={money(q.data.quote.rent)} />
                <Row label={t("price.deposit")} value={money(q.data.quote.deposit)} />
                {q.data.quote.deliveryFee !== null && <Row label={t("price.delivery")} value={`+ ${money(q.data.quote.deliveryFee)}`} />}
                <Row strong label={t("price.totalDue")} value={money(q.data.quote.rent + q.data.quote.deposit)} />
              </dl>
            )}
            <p className="text-xs text-muted">{t("price.note")}</p>
            <Link href={checkoutHref({ listing: slug, ...range(win) })}
              className="mt-2 flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 font-medium text-primary-fg hover:bg-primary-hover">
              {t("when.reserve")}
            </Link>
          </div>
        )
      )}
    </Card>
  );
}

export function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "border-t border-line pt-1 font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="shrink-0"><bdi>{value}</bdi></dd>
    </div>
  );
}

export function CompareButton({ id }: { id: string }) {
  const { t } = useI18n();
  const c = useCompare();
  const on = c.has(id);
  return (
    <div>
      <Button variant="ghost" aria-pressed={on} disabled={!on && c.full} onClick={() => (on ? c.remove(id) : c.add(id))}>
        {on ? t("compare.added") : t("compare.add")}
      </Button>
      {!on && c.full && <p className="mt-1 text-xs text-muted">{t("compare.full")}</p>}
    </div>
  );
}
