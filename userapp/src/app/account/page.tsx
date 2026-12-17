"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { useI18n } from "@/components/i18n-provider";
import { Alert, Button, Card } from "@/components/ui";

type SessionRow = { id: string; userAgent: string | null; ip: string | null; lastSeenAt: string; current: boolean };

export default function AccountPage() {
  const { t, locale } = useI18n();
  const me = useMe();
  const qc = useQueryClient();
  const router = useRouter();

  const sessions = useQuery({
    queryKey: ["sessions"],
    queryFn: () => api<{ items: SessionRow[] }>("/me/sessions"),
    enabled: !!me.data,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => api(`/me/sessions/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sessions"] }),
  });
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: async () => {
      qc.clear();
      router.push("/");
    },
  });

  if (me.isPending) return <p className="text-muted">{t("common.loading")}</p>;
  if (me.isError)
    return (
      <Alert tone="error">
        {me.error.message} <Button variant="ghost" onClick={() => me.refetch()}>{t("common.retry")}</Button>
      </Alert>
    );
  if (!me.data)
    return (
      <Card className="mx-auto max-w-md space-y-4">
        <h1 className="rs-title text-2xl font-semibold">{t("account.title")}</h1>
        <p>{t("account.signedOut")}</p>
        <Link href="/auth?next=/account" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 font-medium text-primary-fg">{t("common.signIn")}</Link>
      </Card>
    );

  const u = me.data;
  const fmt = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="rs-title text-2xl font-semibold">{t("account.title")}</h1>

      <Card className="flex flex-wrap items-center gap-4">
        <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-accent text-2xl font-semibold text-primary">{Array.from(u.name)[0]?.toUpperCase()}</span>
        <div className="min-w-0"><p className="text-xl font-semibold">{u.name}</p>
        <p className="break-all text-muted"><bdi>{u.email}</bdi></p></div>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">{t("account.sessions")}</h2>
        {sessions.isPending && <p className="text-muted">{t("common.loading")}</p>}
        {sessions.isError && <Button variant="ghost" onClick={() => sessions.refetch()}>{t("common.retry")}</Button>}
        <ul className="divide-y divide-line">
          {sessions.data?.items.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm" dir="ltr">{s.userAgent ?? t("common.unknownDevice")}</p>
                <p className="text-xs text-muted">
                  {t("account.lastActive")}: {fmt.format(new Date(s.lastSeenAt))}
                  {s.current && <> · <strong>{t("account.thisDevice")}</strong></>}
                </p>
              </div>
              {!s.current && (
                <Button variant="ghost" onClick={() => revoke.mutate(s.id)} disabled={revoke.isPending}>{t("account.revoke")}</Button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Button variant="ghost" onClick={() => logout.mutate()} disabled={logout.isPending}>{t("common.signOut")}</Button>
    </div>
  );
}
