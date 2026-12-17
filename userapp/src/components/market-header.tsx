"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Box, ChevronDown, Heart, MapPin, Plus, UserRound } from "lucide-react";
import { cityBySlug } from "@rentsathi/shared";
import { useI18n } from "./i18n-provider";
import { LanguageSwitch } from "./language-switch";
import { LocationPicker } from "./location-picker";
import { placeParams, usePlace } from "./place-provider";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui";
import { useMe } from "@/lib/auth";
import { useState } from "react";

const DASHBOARD = process.env.NEXT_PUBLIC_DASHBOARD_URL ?? "http://localhost:3001";

export function Wordmark() {
  return (
    <span dir="ltr" className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-sans text-xl font-bold tracking-[-0.055em]">
      <span className="grid size-9 place-items-center rounded-[11px] bg-primary text-white">
        <Box size={20} strokeWidth={2.15} aria-hidden />
      </span>
      RentSathi <span className="-ms-1 text-primary">AI</span>
    </span>
  );
}

export function MarketHeader() {
  const { t, locale } = useI18n();
  const { place, choosePlace } = usePlace();
  const me = useMe();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const city = place.city && cityBySlug(place.city);
  const location = city ? (locale === "ur" ? city.nameUr : city.nameEn) : t(place.lat === undefined ? "search.chooseCity" : "search.nearMe");
  const checkout = path.startsWith("/checkout");

  return (
    <>
      <a href="#main" className="skip-link rounded-lg bg-surface p-3">{t("nav.skip")}</a>
      <header className="border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex min-h-[68px] max-w-[1344px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-lg" aria-label="RentSathi AI"><Wordmark /></Link>
          {!checkout && (
            <div className="hidden min-w-0 items-center gap-2 sm:flex">
              <Sheet open={open} onOpenChange={setOpen} title={t("search.city")} closeLabel={t("common.close")}
                trigger={<button type="button" className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-canvas"><MapPin size={17} className="text-primary" aria-hidden />{location}<ChevronDown size={14} aria-hidden /></button>}>
                <LocationPicker value={place} onChange={(next) => {
                  choosePlace(next);
                  setOpen(false);
                  if (path !== "/") router.push(`/search?${placeParams(next)}`);
                }} />
              </Sheet>
              <nav aria-label={t("nav.explore")} className="hidden items-center gap-1 border-s border-line ps-2 lg:flex">
                <Link href="/search" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-canvas hover:text-primary">{t("nav.explore")}</Link>
                <Link href="/bookings" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-canvas hover:text-primary">{t("nav.rentals")}</Link>
              </nav>
            </div>
          )}
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitch />
            {!checkout && (
              <>
                <Link href="/saved" aria-label={t("nav.saved")} className="hidden size-11 place-items-center rounded-full text-muted hover:bg-canvas hover:text-primary md:grid"><Heart size={19} aria-hidden /></Link>
                <Link href={me.data ? "/account" : "/auth"} aria-label={me.data ? t("nav.account") : t("common.signIn")} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-primary sm:border sm:border-line"><UserRound size={19} aria-hidden /></Link>
                <Button asChild className="hidden rounded-full px-4 md:inline-flex"><a href={`${DASHBOARD}/owner/start`}><Plus size={17} aria-hidden />{t("nav.list")}</a></Button>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function MarketFooter() {
  const { t } = useI18n();
  const path = usePathname();
  if (path.startsWith("/checkout") || path.endsWith("/receipt")) return null;
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1344px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pb-24 pt-6 sm:px-8 md:pb-6">
        <Link href="/" className="inline-flex min-h-11 items-center"><Wordmark /></Link>
        <div className="flex flex-wrap gap-x-5 text-sm text-muted">
          <Link href="/search" className="inline-flex min-h-11 items-center hover:text-primary">{t("nav.explore")}</Link>
          <Link href="/assistant" className="inline-flex min-h-11 items-center hover:text-primary">{t("asst.title")}</Link>
          <a href={`${DASHBOARD}/owner/start`} className="inline-flex min-h-11 items-center hover:text-primary">{t("nav.list")}</a>
        </div>
      </div>
    </footer>
  );
}
