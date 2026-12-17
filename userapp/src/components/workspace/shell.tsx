"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight, BadgeCheck, Box, Boxes, CalendarDays, ClipboardList, Gauge, Layers, ListRestart, Menu, PanelLeftClose,
  Receipt, Settings, ShieldCheck, Wallet, X, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { useMe, workspaceHome } from "@/lib/auth";
import { useI18n } from "../i18n-provider";
import { ThemeSwitch } from "../theme-switch";
import { LanguageSwitch } from "../language-switch";
import { Alert, Button, PageLoading } from "../ui";
import type { MessageKey } from "@/i18n/messages";

type Item = { href: string; label: MessageKey; Icon: LucideIcon; descendants?: boolean };
const ownerItems: Item[] = [
  { href: "/owner", label: "nav.overview", Icon: Gauge },
  { href: "/owner/inventory", label: "nav.inventory", Icon: Boxes, descendants: true },
  { href: "/owner/packages", label: "nav.packages", Icon: Layers, descendants: true },
  { href: "/owner/calendar", label: "nav.calendar", Icon: CalendarDays },
  { href: "/owner/orders", label: "nav.orders", Icon: ClipboardList, descendants: true },
  { href: "/owner/finance", label: "nav.finance", Icon: Wallet },
  { href: "/owner/settings", label: "nav.settings", Icon: Settings },
  { href: "/owner/start", label: "nav.profile", Icon: BadgeCheck },
];

const platformItems: (Item & { roles?: string[] })[] = [
  { href: "/admin", label: "nav.admin", Icon: ShieldCheck, roles: ["ADMIN"] },
  { href: "/admin/disputes", label: "nav.disputes", Icon: ClipboardList, roles: ["SUPPORT", "ADMIN"] },
  { href: "/admin/refunds", label: "nav.refunds", Icon: Receipt, roles: ["FINANCE", "ADMIN"] },
  { href: "/admin/payouts", label: "nav.payouts", Icon: Wallet, roles: ["FINANCE", "ADMIN"] },
  { href: "/admin/jobs", label: "nav.jobs", Icon: ListRestart, roles: ["ADMIN"] },
];

export function DashboardWordmark() {
  return (
    <span dir="ltr" className="inline-flex items-center gap-2.5 whitespace-nowrap font-heading text-lg font-extrabold tracking-[-.04em]">
      <span className="rs-mark grid size-9 place-items-center rounded-xl"><Box size={19} aria-hidden /></span>
      RentSathi <span className="-ms-1 text-primary">AI</span>
    </span>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const me = useMe();
  const path = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  const logout = useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: () => { queryClient.clear(); router.push("/auth"); },
  });
  useEffect(() => {
    if (me.data === null) router.replace(`/auth?next=${encodeURIComponent(path)}`);
  }, [me.data, path, router]);

  if (me.isPending || me.data === null) return <div className="mx-auto max-w-4xl p-6"><PageLoading label={t("common.loading")} /></div>;
  if (me.isError) return <div className="p-6"><Alert tone="error">
    {me.error.message} <Button variant="ghost" onClick={() => me.refetch()}>{t("common.retry")}</Button>
  </Alert></div>;

  const user = me.data;
  const owner = user.memberships[0];
  const groups = [
    { label: t("nav.owner"), items: owner ? ownerItems : [{ href: "/owner/start", label: "nav.becomeSupplier" as const, Icon: BadgeCheck }] },
    { label: t("nav.platform"), items: user.platformRoles.length ? platformItems.filter((item) => !item.roles || item.roles.some((role) => user.platformRoles.includes(role as typeof user.platformRoles[number]))) : [] },
  ];
  // UI gate only: every admin API route checks the role again on the server.
  const denied = path.startsWith("/admin") && !groups[1]!.items.some((item) => item.href === path);
  const home = workspaceHome(user) ?? "/owner/start";
  const current = groups.flatMap((group) => group.items).find((item) => path === item.href || (item.descendants && path.startsWith(`${item.href}/`)));

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[auto_minmax(0,1fr)]">
      <a href="#dashboard-main" className="skip-link rounded-lg bg-surface p-3">{t("nav.skipWorkspace")}</a>
      <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2 border-b border-line bg-surface px-4 md:hidden">
        <Link href={home} className="inline-flex min-h-11 items-center"><DashboardWordmark /></Link>
        <div className="flex items-center gap-1">
          <LanguageSwitch />
          <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full bg-canvas" aria-controls="dashboard-menu"
            aria-label={t(menuOpen ? "nav.closeMenu" : "nav.openWorkspaceMenu")} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={19} aria-hidden /> : <Menu size={19} aria-hidden />}
          </button>
        </div>
      </header>

      <aside id="dashboard-menu" className={`${menuOpen ? "flex" : "hidden"} flex-col gap-5 border-b border-line bg-surface p-4 md:sticky md:top-0 md:flex md:h-dvh md:overflow-y-auto md:border-b-0 md:border-e ${compact ? "md:w-[84px]" : "md:w-60 lg:w-64"}`}>
        <Link href={home} title="RentSathi AI" className="hidden min-h-11 items-center overflow-hidden rounded-xl px-1.5 md:flex"><DashboardWordmark /></Link>
        {owner && <div className={`rounded-xl bg-canvas px-3.5 py-3 ${compact ? "md:hidden" : ""}`}>
          <p className="truncate text-sm font-semibold" title={owner.organizationName}>{owner.organizationName}</p>
          <p className="text-xs text-muted">{t(`role.${owner.role}` as MessageKey)}</p>
        </div>}

        <nav aria-label={t("nav.workspace")} className="flex-1 space-y-4">
          {groups.filter((group) => group.items.length).map((group) => (
            <div key={group.label}>
              <p className={`mb-1.5 px-3 text-xs font-semibold text-muted ${compact ? "md:sr-only" : ""}`}>{group.label}</p>
              <ul className="space-y-1">
                {group.items.map(({ href, label, Icon }) => {
                  const active = current?.href === href;
                  return <li key={href}><Link href={href} title={compact ? t(label) : undefined} aria-current={active ? "page" : undefined} onClick={() => setMenuOpen(false)}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold motion-safe:transition-colors ${compact ? "md:justify-center" : ""} ${active ? "bg-accent text-primary" : "text-muted hover:bg-canvas hover:text-ink"}`}>
                    <Icon size={19} strokeWidth={1.8} className="shrink-0" aria-hidden /><span className={compact ? "md:sr-only" : ""}>{t(label)}</span>
                  </Link></li>;
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line pt-3 text-sm">
          <Link href="/" title={t("nav.renterView")} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold text-primary hover:bg-canvas ${compact ? "md:justify-center" : ""}`}>
            <ArrowUpRight size={19} className="shrink-0 rtl:-scale-x-100" aria-hidden /><span className={compact ? "md:sr-only" : ""}>{t("nav.renterView")}</span>
          </Link>
          <div className="flex justify-center md:hidden"><ThemeSwitch /></div>
          <Button variant="ghost" className={`w-full ${compact ? "md:px-1 md:text-xs" : ""}`} onClick={() => logout.mutate()} disabled={logout.isPending}>{t("common.signOut")}</Button>
          {logout.isError && <Alert tone="error">{logout.error.message}</Alert>}
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-3 border-b border-line bg-surface/92 px-6 backdrop-blur-md md:flex lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <button type="button" onClick={() => setCompact(!compact)} aria-label={t(compact ? "nav.expand" : "nav.collapse")}
              aria-pressed={compact} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-accent hover:text-primary">
              <PanelLeftClose size={19} className={`${compact ? "-scale-x-100" : ""} rtl:rotate-180`} aria-hidden />
            </button>
            <span className="truncate font-bold">{current ? t(current.label) : t("nav.dashboard")}</span>
          </div>
          <div className="flex min-w-0 items-center gap-3">
            <LanguageSwitch />
            <ThemeSwitch />
            <span className="max-w-40 truncate text-sm font-semibold" title={user.name}>{user.name}</span>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-secondary-fg" aria-hidden>{Array.from(user.name)[0]?.toUpperCase()}</span>
          </div>
        </header>
        <main data-workspace={path.startsWith("/admin") ? "admin" : "owner"} id="dashboard-main" tabIndex={-1} className="mx-auto min-w-0 max-w-[1360px] px-4 py-6 pb-14 outline-none sm:px-6 lg:px-8 lg:py-8">{denied ? <Alert tone="error">{t("admin.denied")}</Alert> : children}</main>
      </div>
    </div>
  );
}
