import type { Metadata } from "next";
// Self-hosted (from the geist package): builds need no network and pages make no third-party font requests.
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { I18nProvider } from "@/components/i18n-provider";


export const metadata: Metadata = { title: "RentSathi Dashboard", description: "Owner and admin workspace" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${GeistSans.variable} min-h-dvh bg-canvas font-sans text-ink antialiased`}>
        <Providers>
          <I18nProvider>{children}</I18nProvider>
        </Providers>
      </body>
    </html>
  );
}
