"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Heart, Package, Sparkles, UserRound } from "lucide-react";
import { useI18n } from "./i18n-provider";

const items = [
  { href: "/", label: "nav.explore", Icon: Compass },
  { href: "/saved", label: "nav.saved", Icon: Heart },
  { href: "/bookings", label: "nav.rentals", Icon: Package },
  { href: "/assistant", label: "nav.assistant", Icon: Sparkles },
  { href: "/account", label: "nav.account", Icon: UserRound },
] as const;

export function BottomNav() {
  const { t } = useI18n();
  const path = usePathname();
  if (path.startsWith("/checkout") || path.endsWith("/receipt")) return null;

  return (
    <nav aria-label={t("nav.primary")} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto flex max-w-md justify-between">
        {items.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" || path.startsWith("/search") : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-md text-center text-[11px] leading-tight ${active ? "font-semibold text-primary" : "text-muted hover:text-primary"}`}>
                <Icon size={19} strokeWidth={active ? 2.25 : 1.65} aria-hidden />
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
