"use client";
import Link from "next/link";
import { ArrowRight, LogOut, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe, workspaceHome } from "@/lib/auth";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { PageHead, SignInPrompt } from "@/components/page-head";
import { Alert, Button, Card, PageLoading, Pill } from "@/components/ui";

type SessionRow = { id: string; userAgent: string | null; ip: string | null; lastSeenAt: string; current: boolean };

/** "Chrome on Windows" from a user agent; the raw text when it isn't a known browser. */
function deviceName(ua: string | null) {
  if (!ua) return null;
  const browser = ([["Edg", "Edge"], ["OPR", "Opera"], ["SamsungBrowser", "Samsung Internet"], ["Firefox", "Firefox"], ["Chrome", "Chrome"], ["Safari", "Safari"]] as const).find(([k]) => ua.includes(`${k}/`))?.[1];
  const system = ([["Android", "Android"], ["iPhone", "iPhone"], ["iPad", "iPad"], ["Windows", "Windows"], ["Mac OS X", "Mac"], ["Linux", "Linux"]] as const).find(([k]) => ua.includes(k))?.[1];
  return browser && system ? `${browser} on ${system}` : ua;
}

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

  if (me.isPending) return <PageLoading label={t("common.loading")} />;
  if (me.isError)
    return (
      <Alert tone="error">
        {me.error.message} <Button variant="ghost" onClick={() => me.refetch()}>{t("common.retry")}</Button>
      </Alert>
    );
  if (!me.data) return <SignInPrompt icon={UserRound} title={t("account.title")} text={t("account.signedOut")} next="/account" />;

  const u = me.data;
  const workspace = workspaceHome(u);
  const fmt = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  return (
    <div className="space-y-6">
      <PageHead title={t("account.title")}>
        <Button variant="ghost" onClick={() => logout.mutate()} disabled={logout.isPending}><LogOut size={16} aria-hidden />{t("common.signOut")}</Button>
      </PageHead>
      {logout.isError && <Alert tone="error">{logout.error.message}</Alert>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-2">
      <Card className="flex flex-wrap items-center gap-4">
        <span aria-hidden className="grid size-16 place-items-center rounded-full bg-secondary font-heading text-2xl font-bold text-secondary-fg">{Array.from(u.name)[0]?.toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">{u.name}</h2>
          <p className="break-all text-muted"><bdi>{u.email}</bdi></p>
        </div>
        {!u.platformRoles.length && <Pill className="bg-accent text-primary">{t(u.memberships.length ? "auth.role.OWNER" : `auth.role.${u.accountType}`)}</Pill>}
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold">{t("nav.dashboard")}</h2>
        {u.memberships.map((m) => (
          <div key={m.organizationId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div><p className="font-semibold">{m.organizationName}</p><p className="text-muted">{t(`role.${m.role}` as MessageKey)}</p></div>
            <Pill className={m.approvalStatus === "APPROVED" ? "bg-success-bg text-success" : "bg-pending-bg text-pending"}>{t(`approval.${m.approvalStatus}` as MessageKey)}</Pill>
          </div>
        ))}
        {u.platformRoles.length > 0 && <p className="text-sm text-muted">{t("home.platformRoles")}: {u.platformRoles.join(", ")}</p>}
        {!u.memberships.length && !u.platformRoles.length && <p className="text-sm text-muted">{t("home.owner.d")}</p>}
        <Button asChild variant={workspace ? "primary" : "ghost"}>
          <Link href={workspace ?? "/owner/start"}>{t(workspace ? "nav.dashboard" : "nav.becomeSupplier")}<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden /></Link>
        </Button>
      </Card>

      <Card className="xl:col-span-2">
        <h2 className="mb-2 font-bold">{t("account.sessions")}</h2>
        {sessions.isPending && <p className="text-muted">{t("common.loading")}</p>}
        {sessions.isError && <Button variant="ghost" onClick={() => sessions.refetch()}>{t("common.retry")}</Button>}
        <ul className="divide-y divide-line">
          {sessions.data?.items.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold" dir="ltr" title={s.userAgent ?? undefined}>{deviceName(s.userAgent) ?? t("common.unknownDevice")}</p>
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
      </div>
    </div>
  );
}
