"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MarketFooter, MarketHeader } from "./market-header";
import { PlaceProvider } from "./place-provider";
import Link from "next/link";
import { useI18n } from "./i18n-provider";
import { marketNav } from "./market-nav";
import { BottomNav } from "./bottom-nav";

export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { t } = useI18n();
  const personal = ["/account", "/bookings", "/saved"].includes(path);
  // Owner and admin pages have their own frame (components/workspace/shell.tsx).
  if (/^\/(owner|admin)(\/|$)/.test(path)) return children;
  if (path === "/ui-preview") return <main id="main" className="mx-auto max-w-[1440px] px-3 pb-12 pt-5 sm:px-8">{children}</main>;

  const checkout = path === "/checkout" || path.startsWith("/checkout/");
  const receipt = path.endsWith("/receipt");
  const fullNavigation = !checkout && !receipt;

  return (
    <PlaceProvider>
      <div className={`flex min-h-dvh flex-col print:block print:min-h-0 ${fullNavigation ? "pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0" : ""}`}>
        <MarketHeader compact={!fullNavigation} />
        <main data-view={path.split("/")[1] || "home"} id="main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1344px] flex-1 px-4 pb-12 pt-5 sm:px-8 sm:pt-7 print:p-0">
          {personal ? <div className="rs-personal-layout">
            <nav className="rs-personal-nav" aria-label={t("footer.renter")}>
              {marketNav.filter(({ href }) => ["/account", "/bookings", "/saved"].includes(href)).map(({ href, label, Icon }) => (
                <Link href={href} key={href} aria-current={path === href ? "page" : undefined}><Icon size={18} aria-hidden />{t(label)}</Link>
              ))}
            </nav>
            <div className="min-w-0">{children}</div>
          </div> : path.startsWith("/auth") ? <div className="rs-auth-layout"><div className="rs-auth-photo"><p>{t("home.title")}</p><span>{t("home.subtitle")}</span></div><div className="rs-auth-form">{children}</div></div> : children}
        </main>
        {fullNavigation && <><MarketFooter /><BottomNav /></>}
      </div>
    </PlaceProvider>
  );
}
