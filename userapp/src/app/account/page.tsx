"use client";
import Link from "next/link";
import { ArrowRight, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe, workspaceHome } from "@/lib/auth";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/components/i18n-provider";
import { PageHead, SignInPrompt } from "@/components/page-head";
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
  if (!me.data) return <SignInPrompt icon={UserRound} title={t("account.title")} text={t("account.signedOut")} next="/account" />;

  const u = me.data;
  const workspace = workspaceHome(u);
  const fmt = new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
  return (
    <div className="rs-account-page space-y-5">
      <PageHead icon={UserRound} title={t("account.title")}>
        <Button variant="ghost" onClick={() => logout.mutate()} disabled={logout.isPending}>{t("common.signOut")}</Button>
      </PageHead>
      {logout.isError && <Alert tone="error">{logout.error.message}</Alert>}

      <div className="rs-account-grid">
      <div className="grid min-w-0 gap-4">
      <Card className="rs-account-profile flex flex-wrap items-center gap-4">
        <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-accent text-2xl font-semibold text-primary">{Array.from(u.name)[0]?.toUpperCase()}</span>
        <div className="min-w-0"><p className="text-xl font-semibold">{u.name}</p>
        <p className="break-all text-muted"><bdi>{u.email}</bdi></p></div>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-semibold">{t("nav.dashboard")}</h2>
        {u.memberships.map((m) => (
          <div key={m.organizationId} className="text-sm">
            <p className="font-medium">{m.organizationName}</p>
            <p className="text-muted">{t(`role.${m.role}` as MessageKey)} · {t(`approval.${m.approvalStatus}` as MessageKey)}</p>
          </div>
        ))}
        {u.platformRoles.length > 0 && <p className="text-sm text-muted">{t("home.platformRoles")}: {u.platformRoles.join(", ")}</p>}
        {!workspace && <p className="text-sm text-muted">{t("home.noOrgs")}</p>}
        <Button asChild variant={workspace ? "primary" : "ghost"}>
          <Link href={workspace ?? "/owner/start"}>{t(workspace ? "nav.dashboard" : "nav.becomeSupplier")}<ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden /></Link>
        </Button>
      </Card>
      </div>

      <Card className="rs-account-sessions">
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

      </div>
    </div>
  );
}
