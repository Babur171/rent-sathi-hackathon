import type { Metadata, Viewport } from "next";
// Self-hosted (from the geist package): builds need no network and pages make no third-party font requests.
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { localeDirection, LOCALE_COOKIE, readLocale } from "@rentsathi/shared";
import "./globals.css";
import { Providers } from "@/components/providers";
import { MarketFooter, MarketHeader } from "@/components/market-header";
import { PlaceProvider } from "@/components/place-provider";
import { BottomNav } from "@/components/bottom-nav";
import { I18nProvider } from "@/components/i18n-provider";


const urduFont = localFont({ src: "../../../shared/assets/NotoSansArabic-Regular.ttf", variable: "--font-urdu", display: "swap", preload: false });

export const metadata: Metadata = {
  title: "RentSathi AI — Rent equipment near you",
  description: "Find, reserve and collect equipment across Pakistan.",
};
export const viewport: Viewport = { themeColor: "#f7f8f5", viewportFit: "cover", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = readLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return (
    <html lang={locale} dir={localeDirection(locale)}>
      <body className={`${GeistSans.variable} ${urduFont.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}>
        <Providers>
          <I18nProvider initialLocale={locale}>
            <PlaceProvider>
              <MarketHeader />
              <main id="main" tabIndex={-1} className="mx-auto min-h-[65dvh] max-w-[1344px] px-4 pb-12 pt-5 sm:px-8 sm:pt-7">{children}</main>
              <MarketFooter />
              <BottomNav />
            </PlaceProvider>
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
