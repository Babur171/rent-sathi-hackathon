import type { Metadata, Viewport } from "next";
// Self-hosted (from the geist package): builds need no network and pages make no third-party font requests.
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { BottomNav } from "@/components/bottom-nav";
import { I18nProvider } from "@/components/i18n-provider";


export const metadata: Metadata = {
  title: "RentSathi — Rent equipment near you",
  description: "Find, reserve and collect equipment across Pakistan.",
};
export const viewport: Viewport = { themeColor: "#0f5e5c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}>
        <Providers>
          <I18nProvider>
            <main className="mx-auto max-w-5xl px-4 pb-24 pt-6">{children}</main>
            <BottomNav />
          </I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
