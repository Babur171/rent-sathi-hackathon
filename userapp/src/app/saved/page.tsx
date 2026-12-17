"use client";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFavorites } from "@/lib/favorites";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { mediaUrl, money, titleOf } from "@/lib/format";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";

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
  if (!me.data)
    return (
      <Card className="mx-auto max-w-md space-y-3">
        <h1 className="rs-title">{t("saved.title")}</h1>
        <p>{t("account.signedOut")}</p>
        <Link href="/auth?next=/saved" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("common.signIn")}</Link>
      </Card>
    );

  return (
    <div className="space-y-4">
      <h1 className="rs-title text-2xl font-semibold">{t("saved.title")}</h1>
      {favs.isPending && <p className="text-muted">{t("common.loading")}</p>}
      {favs.isError && <Alert tone="error">{t("search.error")} <Button variant="ghost" onClick={() => favs.refetch()}>{t("common.retry")}</Button></Alert>}
      {favs.data?.items.length === 0 && (
        <Card className="space-y-3">
          <p>{t("saved.empty")}</p>
          <Link href="/" className="text-primary underline">{t("saved.browse")}</Link>
        </Card>
      )}
      <ul className="grid gap-3 xl:grid-cols-2">
        {favs.data?.items.map((f) => (
          <li key={f.listingId} className="flex flex-wrap gap-3 rounded-lg border border-line bg-surface p-3">
            <div className="aspect-[4/3] w-20 sm:w-28 shrink-0 overflow-hidden rounded bg-canvas">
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
