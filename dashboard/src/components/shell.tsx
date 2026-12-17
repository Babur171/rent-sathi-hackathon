"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { useI18n } from "./i18n-provider";
import { Alert, Button } from "./ui";
import type { MessageKey } from "@/i18n/messages";

const RENTER_APP = process.env.NEXT_PUBLIC_USERAPP_URL ?? "http://localhost:3000";

type NavItem = { href: string; label: MessageKey; ready: boolean };
const ownerNav: NavItem[] = [
  { href: "/owner", label: "nav.overview", ready: true },
  { href: "/owner/inventory", label: "nav.inventory", ready: true },
  { href: "/owner/packages", label: "nav.packages", ready: true },
  { href: "/owner/calendar", label: "nav.calendar", ready: true },
  { href: "/owner/orders", label: "nav.orders", ready: true },
  { href: "/owner/finance", label: "nav.finance", ready: true },
  { href: "/owner/settings", label: "nav.settings", ready: true },
  { href: "/owner/start", label: "nav.profile", ready: true },
];

/**
 * Signed-in frame for every dashboard page. Which links show is a convenience only:
 * the API checks membership, branch scope and platform roles on every request.
 */
export function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const me = useMe();
  const path = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      qc.clear();
      router.push("/login");
    },
  });

  useEffect(() => {
    if (me.data === null) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [me.data, path, router]);

  if (me.isPending || me.data === null) return <p className="p-6 text-muted">{t("common.loading")}</p>;
  if (me.isError)
    return (
      <div className="p-6">
        <Alert tone="error">
          {me.error.message} <Button variant="ghost" onClick={() => me.refetch()}>{t("common.retry")}</Button>
        </Alert>
      </div>
    );

  const u = me.data;
  const isOwnerSide = u.memberships.length > 0;
  const isPlatform = u.platformRoles.length > 0;

  const link = (i: NavItem) => {
    const active = ["/owner/inventory", "/owner/packages", "/owner/orders"].includes(i.href) ? path.startsWith(i.href) : path === i.href;
    if (!i.ready)
      return (
        <span aria-disabled="true" title={t("common.soon")} className="flex min-h-11 cursor-not-allowed items-center justify-between rounded-md px-3 text-sm text-muted/70">
          {t(i.label)} <span className="text-[10px] uppercase">{t("common.soon")}</span>
        </span>
      );
    return (
      <Link href={i.href} aria-current={active ? "page" : undefined}
        className={`flex min-h-11 items-center rounded-md px-3 text-sm ${active ? "bg-canvas font-semibold text-primary" : "hover:bg-canvas"}`}>
        {t(i.label)}
      </Link>
    );
  };

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-64 shrink-0 flex-col border-e border-line bg-surface p-4 md:flex">
        <Link href="/" className="mb-6 font-semibold text-primary">RentSathi</Link>
        <nav aria-label="Dashboard" className="flex-1 space-y-6">
          {isOwnerSide && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{t("nav.owner")}</p>
              <ul className="space-y-1">{ownerNav.map((i) => <li key={i.href}>{link(i)}</li>)}</ul>
            </div>
          )}
          {!isOwnerSide && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{t("nav.owner")}</p>
              <ul className="space-y-1"><li>{link({ href: "/owner/start", label: "nav.becomeSupplier", ready: true })}</li></ul>
            </div>
          )}
          {isPlatform && (
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">{t("nav.platform")}</p>
              <ul className="space-y-1">
                <li>{link({ href: "/admin", label: "nav.admin", ready: true })}</li>
                {u.platformRoles.some((r) => r === "FINANCE" || r === "ADMIN") && <li>{link({ href: "/admin/refunds", label: "nav.refunds", ready: true })}</li>}
                {u.platformRoles.some((r) => r === "SUPPORT" || r === "ADMIN") && <li>{link({ href: "/admin/disputes", label: "nav.disputes", ready: true })}</li>}
                {u.platformRoles.some((r) => r === "FINANCE" || r === "ADMIN") && <li>{link({ href: "/admin/payouts", label: "nav.payouts", ready: true })}</li>}
                {u.platformRoles.includes("ADMIN") && <li>{link({ href: "/admin/jobs", label: "nav.jobs", ready: true })}</li>}
              </ul>
            </div>
          )}
        </nav>
        <div className="space-y-3 border-t border-line pt-4 text-sm">
          <a href={RENTER_APP} className="block text-primary underline">{t("nav.renterView")}</a>
          <Button variant="ghost" className="w-full" onClick={() => logout.mutate()} disabled={logout.isPending}>{t("common.signOut")}</Button>
        </div>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
