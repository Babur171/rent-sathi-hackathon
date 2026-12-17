import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { localeDirection, LOCALE_COOKIE, readLocale } from "@rentsathi/shared";
import "./globals.css";
import { Providers } from "@/components/providers";


const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter", display: "swap", weight: "100 900",
});
const jakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-jakarta", display: "swap", weight: "200 800",
});
const urduFont = localFont({
  src: [
    { path: "../../../shared/assets/NotoNaskhArabic-Regular.ttf", weight: "400" },
    { path: "../../../shared/assets/NotoNaskhArabic-Bold.ttf", weight: "700" },
  ],
  variable: "--font-urdu", display: "swap", preload: false,
});

export const metadata: Metadata = { title: "RentSathi Dashboard", description: "Owner and admin workspace" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = readLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  return (
    <html lang={locale} dir={localeDirection(locale)} suppressHydrationWarning>
      <body className={`${inter.variable} ${jakarta.variable} ${urduFont.variable} ${GeistMono.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}>
        <Providers initialLocale={locale}>{children}
        </Providers>
      </body>
    </html>
  );
}
