"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { MarketFooter, MarketHeader } from "./market-header";
import { PlaceProvider } from "./place-provider";
import { BottomNav } from "./bottom-nav";

export function AppFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (path === "/ui-preview") return <main id="main" className="mx-auto max-w-[1440px] px-3 pb-12 pt-5 sm:px-8">{children}</main>;

  const checkout = path === "/checkout" || path.startsWith("/checkout/");
  const receipt = path.endsWith("/receipt");
  const fullNavigation = !checkout && !receipt;

  return (
    <PlaceProvider>
      <div className={`flex min-h-dvh flex-col print:block print:min-h-0 ${fullNavigation ? "pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] md:pb-0 print:pb-0" : ""}`}>
        <MarketHeader compact={!fullNavigation} />
        <main id="main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1344px] flex-1 px-4 pb-12 pt-5 sm:px-8 sm:pt-7 print:p-0">
          {children}
        </main>
        {fullNavigation && <><MarketFooter /><BottomNav /></>}
      </div>
    </PlaceProvider>
  );
}
