import type { Metadata } from "next";
// Self-hosted (from the geist package): builds need no network and pages make no third-party font requests.
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { localeDirection, LOCALE_COOKIE, readLocale } from "@rentsathi/shared";
import "./globals.css";
import { Providers } from "@/components/providers";
import { I18nProvider } from "@/components/i18n-provider";


const urduFont = localFont({ src: "../../../shared/assets/NotoSansArabic-Regular.ttf", variable: "--font-urdu", display: "swap", preload: false });

export const metadata: Metadata = { title: "RentSathi Dashboard", description: "Owner and admin workspace" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = readLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return (
    <html lang={locale} dir={localeDirection(locale)}>
      <body className={`${GeistSans.variable} ${urduFont.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}>
        <Providers>
          <I18nProvider initialLocale={locale}>{children}</I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
