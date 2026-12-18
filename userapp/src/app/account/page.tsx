"use client";
import Link from "next/link";
import { Heart, LogOut, Package, Store, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe, workspaceHome } from "@/lib/auth";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { LanguageSwitch } from "@/components/language-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { SignInPrompt } from "@/components/page-head";
import { Alert, Button, PageLoading } from "@/components/ui";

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
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="flex flex-wrap items-center gap-5">
        <span aria-hidden className="grid size-20 place-items-center rounded-full bg-secondary font-heading text-3xl font-bold text-secondary-fg">{Array.from(u.name)[0]?.toUpperCase()}</span>
        <div className="min-w-0 flex-1 basis-56">
          <h1 className="rs-title">{u.name}</h1>
          <p className="break-all text-muted"><bdi>{u.email}</bdi></p>
        </div>
        <Button variant="ghost" onClick={() => logout.mutate()} disabled={logout.isPending}><LogOut size={16} aria-hidden />{t("common.signOut")}</Button>
      </header>
      {logout.isError && <Alert tone="error">{logout.error.message}</Alert>}

      <ul className="grid gap-3 sm:grid-cols-3">
        {([["/bookings", Package, t("nav.rentals"), t("account.rentalsHint")], ["/saved", Heart, t("nav.saved"), t("account.savedHint")],
          [workspace ?? "/owner/start", Store, u.memberships[0]?.organizationName ?? t(workspace ? "nav.dashboard" : "nav.becomeSupplier"), u.memberships[0] ? `${t(`role.${u.memberships[0].role}` as MessageKey)} · ${t(`approval.${u.memberships[0].approvalStatus}` as MessageKey)}` : workspace ? u.platformRoles.join(", ") : t("home.owner.d")]] as const).map(([href, Icon, name, hint]) => (
          <li key={href}>
            <Link href={href} className="flex h-full items-start gap-4 rounded-3xl border border-line bg-surface p-5 transition-shadow hover:shadow-lift sm:flex-col sm:gap-8">
              <Icon size={26} strokeWidth={1.7} className="shrink-0 text-primary" aria-hidden />
              <span className="min-w-0"><span className="block text-lg font-bold">{name}</span><span className="block text-sm text-muted">{hint}</span></span>
            </Link>
          </li>
        ))}
      </ul>

      <section>
        <h2 className="mb-2 text-xl font-bold">{t("account.prefs")}</h2>
        <div className="divide-y divide-line border-y border-line">
          <div className="flex min-h-16 items-center justify-between gap-3"><span className="font-medium">{t("common.language")}</span><LanguageSwitch /></div>
          <div className="flex min-h-16 items-center justify-between gap-3"><span className="font-medium">{t("account.theme")}</span><ThemeSwitch /></div>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">{t("account.sessions")}</h2>
        {sessions.isPending && <p className="text-muted">{t("common.loading")}</p>}
        {sessions.isError && <Button variant="ghost" onClick={() => sessions.refetch()}>{t("common.retry")}</Button>}
        <ul className="divide-y divide-line border-y border-line">
          {sessions.data?.items.map((s) => (
            <li key={s.id} className="flex min-h-16 flex-wrap items-center justify-between gap-2 py-3">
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
      </section>
    </div>
  );
}
