"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MarketFooter, MarketHeader } from "./market-header";
import { PlaceProvider } from "./place-provider";
import Link from "next/link";
import { useI18n } from "./i18n-provider";
import { marketNav } from "./market-nav";
import { BottomNav } from "./bottom-nav";

const PERSONAL: string[] = ["/account", "/bookings", "/saved"];

export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  // Owner and admin pages have their own frame (components/workspace/shell.tsx).
  if (/^\/(owner|admin)(\/|$)/.test(path)) return children;
  if (path === "/ui-preview") return <main id="main" className="mx-auto max-w-[1440px] px-3 pb-12 pt-5 sm:px-8">{children}</main>;

  const focused = path === "/checkout" || path.startsWith("/checkout/") || path.endsWith("/receipt");
  const auth = path.startsWith("/auth");

  return (
    <PlaceProvider>
      <div className={`flex min-h-dvh flex-col print:block print:min-h-0 ${focused ? "" : "pb-[calc(4rem+1px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0"}`}>
        <MarketHeader compact={focused} />
        <main data-view={path.split("/")[1] || "home"} id="main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 pb-14 pt-6 outline-none sm:px-8 sm:pt-8 print:p-0">
          {PERSONAL.includes(path) ? <PersonalFrame path={path}>{children}</PersonalFrame> : auth ? <AuthFrame>{children}</AuthFrame> : children}
        </main>
        {!focused && <><MarketFooter /><BottomNav /></>}
      </div>
    </PlaceProvider>
  );
}

/** My rentals, saved and account share one side menu on wide screens; phones use the bottom bar. */
function PersonalFrame({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="grid items-start gap-8 md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
      <nav className="hidden gap-1 md:sticky md:top-24 md:grid" aria-label={t("footer.renter")}>
        {marketNav.filter(({ href }) => PERSONAL.includes(href)).map(({ href, label, Icon }) => (
          <Link href={href} key={href} aria-current={path === href ? "page" : undefined}
            className="flex min-h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-muted hover:bg-surface hover:text-ink aria-[current=page]:bg-accent aria-[current=page]:text-primary">
            <Icon size={18} aria-hidden />{t(label)}
          </Link>
        ))}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function AuthFrame({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-card md:min-h-[40rem] md:grid-cols-2">
      <div className="relative hidden flex-col justify-end gap-3 bg-[#05231b] p-9 text-white md:flex">
        <Image src="/marketplace/hero.webp" alt="" fill priority sizes="32rem" className="object-cover object-[78%_center] rtl:-scale-x-100" />
        <div className="absolute inset-0 bg-linear-to-t from-[#031a14] via-[#031a14]/55 via-45% to-transparent" />
        <p className="relative max-w-[16ch] font-heading text-3xl leading-tight font-bold tracking-tight rtl:leading-normal">{t("home.title")}</p>
        <p className="relative max-w-[36ch] leading-relaxed text-white/85">{t("home.subtitle")}</p>
      </div>
      <div className="min-w-0 self-center px-5 py-8 sm:px-10">{children}</div>
    </div>
  );
}
