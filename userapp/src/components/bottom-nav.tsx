"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "./i18n-provider";
import type { MessageKey } from "@/i18n/messages";

const items: { href: string; label: MessageKey }[] = [
  { href: "/", label: "nav.explore" },
  { href: "/saved", label: "nav.saved" },
  { href: "/bookings", label: "nav.rentals" },
  { href: "/messages", label: "nav.inbox" },
  { href: "/account", label: "nav.account" },
];

export function BottomNav() {
  const { t } = useI18n();
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 border-t border-line bg-surface md:hidden">
      <ul className="mx-auto flex max-w-md justify-between">
        {items.map((i) => {
          const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
          return (
            <li key={i.href} className="flex-1">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 items-center justify-center text-sm ${active ? "font-semibold text-primary" : "text-muted hover:text-primary"}`}
              >
                {t(i.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
