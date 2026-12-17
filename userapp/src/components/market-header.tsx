"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, Box, ChevronDown, Heart, LayoutDashboard, MapPin, Menu, Plus, UserRound } from "lucide-react";
import { cityBySlug } from "@rentsathi/shared";
import { useState } from "react";
import { useI18n } from "./i18n-provider";
import { ThemeSwitch } from "./theme-switch";
import { LanguageSwitch } from "./language-switch";
import { LocationPicker } from "./location-picker";
import { placeParams, usePlace } from "./place-provider";
import { marketNav, marketSection } from "./market-nav";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui";
import { useMe, workspaceHome } from "@/lib/auth";

const iconLink = "grid size-11 shrink-0 place-items-center rounded-full hover:bg-accent hover:text-primary";

/** "Dashboard" for suppliers and staff, "List equipment" for everyone else. */
function useWorkspaceLink() {
  const { t } = useI18n();
  const home = workspaceHome(useMe().data);
  return home ? { href: home, label: t("nav.dashboard"), Icon: LayoutDashboard } : { href: "/owner/start", label: t("nav.list"), Icon: Plus };
}

export function Wordmark() {
  return (
    <span dir="ltr" className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-sans text-lg font-bold tracking-[-0.055em] sm:text-xl">
      <span className="rs-mark grid size-9 place-items-center rounded-[11px] bg-primary text-primary-fg">
        <Box size={20} strokeWidth={2.15} aria-hidden />
      </span>
      RentSathi <span className="-ms-1 text-primary">AI</span>
    </span>
  );
}

export function MarketHeader({ compact }: { compact: boolean }) {
  const { t } = useI18n();
  return (
    <>
      <a href="#main" className="skip-link rounded-lg bg-surface p-3 print:hidden">{t("nav.skip")}</a>
      <header className="rs-masthead border-b border-line bg-surface print:hidden">
        <div className="mx-auto flex min-h-[68px] max-w-[1344px] items-center justify-between gap-2 px-4 sm:px-8">
          <Link href="/" className="inline-flex min-h-11 shrink-0 items-center rounded-lg" aria-label="RentSathi AI"><Wordmark /></Link>
          {compact ? (
            <div className="flex items-center gap-1"><LanguageSwitch compact /><ThemeSwitch /></div>
          ) : <HeaderNavigation />}
        </div>
      </header>
    </>
  );
}

function HeaderNavigation() {
  const { t, locale } = useI18n();
  const { place, choosePlace } = usePlace();
  const me = useMe();
  const workspace = useWorkspaceLink();
  const [cityOpen, setCityOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const active = marketSection(path);
  const city = place.city && cityBySlug(place.city);
  const location = city ? (locale === "ur" ? city.nameUr : city.nameEn) : t(place.lat === undefined ? "search.chooseCity" : "search.nearMe");
  const accountHref = me.data ? "/account" : "/auth";
  const accountLabel = t(me.data ? "nav.account" : "common.signIn");

  return (
    <>
      <nav aria-label={t("nav.primary")} className="hidden min-w-0 flex-1 justify-center gap-0.5 lg:flex">
        {marketNav.filter(({ href }) => href !== "/saved" && href !== "/account").map(({ href, label }) => (
          <Link key={href} href={href === "/" ? "/search" : href} aria-current={active === href ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-2.5 text-sm whitespace-nowrap xl:px-4 ${active === href ? "bg-accent font-semibold text-primary" : "font-medium text-muted hover:bg-canvas hover:text-primary"}`}>
            {t(label)}
          </Link>
        ))}
      </nav>
      <div className="flex shrink-0 items-center gap-1">
        <Sheet open={cityOpen} onOpenChange={setCityOpen} title={t("search.city")} closeLabel={t("common.close")}
          trigger={
            <button type="button" aria-label={`${t("search.city")}: ${location}`} title={location}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line px-2 text-sm font-medium hover:bg-accent xl:px-3">
              <MapPin size={17} className="shrink-0 text-primary" aria-hidden />
              <span className="hidden max-w-28 truncate sm:inline lg:hidden xl:inline">{location}</span>
              <ChevronDown size={13} className="hidden shrink-0 xl:block" aria-hidden />
            </button>
          }>
          <LocationPicker value={place} onChange={(next) => {
            choosePlace(next);
            setCityOpen(false);
            if (path === "/search") {
              const filters = new URLSearchParams(window.location.search);
              for (const key of ["city", "lat", "lng", "radiusKm"]) filters.delete(key);
              placeParams(next).forEach((value, key) => filters.set(key, value));
              router.replace(filters.size ? `/search?${filters}` : "/search", { scroll: false });
            }
          }} />
        </Sheet>
        <div className="hidden items-center gap-1 lg:flex">
          <ThemeSwitch />
          <LanguageSwitch />
          <Link href="/saved" aria-label={t("nav.saved")} aria-current={active === "/saved" ? "page" : undefined}
            className={`${iconLink} ${active === "/saved" ? "bg-accent text-primary" : "text-muted"}`}><Heart size={18} aria-hidden /></Link>
          <Link href={accountHref} aria-label={accountLabel} aria-current={active === "/account" ? "page" : undefined}
            className={`${iconLink} border border-line ${active === "/account" ? "bg-accent text-primary" : "text-muted"}`}><UserRound size={18} aria-hidden /></Link>
          <Button asChild className="ms-1 rounded-full px-3.5"><Link href={workspace.href}><workspace.Icon size={16} aria-hidden />{workspace.label}</Link></Button>
        </div>
        <div className="lg:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen} title={t("nav.menu")} closeLabel={t("common.close")}
            trigger={<button type="button" aria-label={t("nav.openMenu")} className={`${iconLink} border border-line text-ink`}><Menu size={20} aria-hidden /></button>}>
            <nav aria-label={t("nav.primary")} className="space-y-1">
              {marketNav.map(({ href, label, Icon }) => (
                <Link key={href} href={href === "/account" ? accountHref : href === "/" ? "/search" : href} onClick={() => setMenuOpen(false)}
                  aria-current={active === href ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium ${active === href ? "bg-accent text-primary" : "hover:bg-canvas"}`}>
                  <Icon size={18} aria-hidden />{href === "/account" ? accountLabel : t(label)}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex items-center gap-2 border-t border-line pt-4"><ThemeSwitch /><LanguageSwitch /></div>
            <Button asChild className="mt-4 w-full"><Link href={workspace.href} onClick={() => setMenuOpen(false)}><workspace.Icon size={16} aria-hidden />{workspace.label}</Link></Button>
          </Sheet>
        </div>
      </div>
    </>
  );
}

export function MarketFooter() {
  const { t } = useI18n();
  const workspace = useWorkspaceLink();
  const active = marketSection(usePathname());
  const groups = [
    { label: "footer.marketplace", links: marketNav.filter(({ href }) => href === "/" || href === "/assistant") },
    { label: "footer.renter", links: marketNav.filter(({ href }) => href === "/bookings" || href === "/saved") },
  ] as const;

  return (
    <footer className="rs-footer border-t border-line bg-surface print:hidden">
      <div className="mx-auto max-w-[1344px] px-4 sm:px-8">
        <div className="grid grid-cols-2 gap-x-5 gap-y-5 py-6 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-8 sm:py-8">
          <div className="col-span-2 min-w-0 sm:col-span-1">
            <Link href="/" aria-label="RentSathi AI" className="inline-flex min-h-11 items-center rounded-lg"><Wordmark /></Link>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">{t("footer.tagline")}</p>
          </div>
          {groups.map(({ label, links }) => (
            <nav key={label} aria-label={t(label)} className="min-w-0">
              <p className="mb-1 text-sm font-semibold">{t(label)}</p>
              <ul>
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href === "/" ? "/search" : href} aria-current={active === href ? "page" : undefined}
                      className="inline-flex min-h-11 items-center rounded-lg text-sm text-muted hover:text-primary hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-primary">
                      {href === "/assistant" ? t("asst.title") : t(label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 border-t border-line py-2">
          <p className="py-2 text-xs text-muted" dir="ltr">© RentSathi AI</p>
          <Link href={workspace.href} className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-primary hover:underline">
            {workspace.label}<ArrowUpRight size={16} className="rtl:-scale-x-100" aria-hidden />
          </Link>
        </div>
      </div>
    </footer>
  );
}
