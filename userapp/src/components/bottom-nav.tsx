"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "./i18n-provider";
import { marketNav, marketSection } from "./market-nav";

export function BottomNav() {
  const { t } = useI18n();
  const section = marketSection(usePathname());

  return (
    <nav aria-label={t("nav.primary")} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="mx-auto flex max-w-md justify-between">
        {marketNav.map(({ href, label, Icon }) => {
          const active = section === href;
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
