"use client";
import { createContext, useCallback, useContext, type ReactNode } from "react";
import { messages, type Locale, type MessageKey } from "@/i18n/messages";

const Ctx = createContext<{ locale: Locale; t: (k: MessageKey) => string } | null>(null);

/** Text lookup for the interface. English only. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const t = useCallback((k: MessageKey) => messages[k] ?? k, []);
  return <Ctx.Provider value={{ locale: "en", t }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n outside I18nProvider");
  return v;
}
