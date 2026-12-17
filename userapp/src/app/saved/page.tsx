"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFavorites } from "@/lib/favorites";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { mediaUrl, money, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { EmptyState, PageHead, SignInPrompt } from "@/components/page-head";
import { Alert, Button } from "@/components/ui";

export default function SavedPage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const qc = useQueryClient();
  const favs = useFavorites(!!me.data);
  const remove = useMutation({
    mutationFn: (id: string) => api(`/me/favorites/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["favorites"] }),
  });

  if (me.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (!me.data) return <SignInPrompt icon={Heart} title={t("saved.title")} text={t("account.signedOut")} next="/saved" />;

  return (
    <div className="space-y-5">
      <PageHead icon={Heart} title={t("saved.title")}>{!!favs.data?.items.length && <span className="rs-view-count">{favs.data.items.length}</span>}</PageHead>
      {favs.isPending && <p className="text-muted">{t("common.loading")}</p>}
      {favs.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => favs.refetch()}>{t("common.retry")}</Button></Alert>}
      {favs.data?.items.length === 0 && <EmptyState icon={Heart} text={t("saved.empty")} href="/search" action={t("saved.browse")} />}
      <ul className="rs-saved-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {favs.data?.items.map((f) => (
          <li key={f.listingId} className="rs-saved-card grid gap-3 rounded-2xl border border-line bg-surface p-3">
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-canvas">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {f.photo && <img src={mediaUrl(f.photo, f.slug)!} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5 text-sm">
              {f.available ? (
                <Link href={`/equipment/${f.slug}`} className="font-semibold hover:text-primary">{titleOf(f, locale)}</Link>
              ) : (
                <p className="font-semibold text-muted">{titleOf(f, locale)}</p>
              )}
              <p className="text-muted">{f.area}, {f.city} · {f.ownerName}</p>
              {f.dailyRate && <p><span dir="ltr">{money(f.dailyRate)}</span> {t("card.perDay")}</p>}
              {!f.available && <p className="font-medium text-pending">• {t("saved.unavailable")}</p>}
            </div>
            <Button variant="ghost" onClick={() => remove.mutate(f.listingId)} disabled={remove.isPending}>{t("saved.remove")}</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
