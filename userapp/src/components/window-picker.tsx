"use client";
import { useId } from "react";
import { useI18n } from "./i18n-provider";
import { AppSelect } from "./ui/controls";
import { inputStyles } from "./ui";
import { pkToday, pkToUtc, span } from "@/lib/format";

export type Win = { date: string; hour: number; minutes: number };
export const defaultWin = (): Win => ({ date: pkToday(1), hour: 10, minutes: 240 });
export const winRange = (w: Win) => {
  const start = pkToUtc(w.date, Math.floor(w.hour), (w.hour % 1) * 60);
  return { start, end: new Date(start.getTime() + w.minutes * 60_000) };
};
export const winQuery = (w: Win) => {
  const { start, end } = winRange(w);
  return `start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`;
};

const DURATIONS = [60, 120, 240, 480, 1440, 2880, 4320, 10080];
export const HOURS = Array.from({ length: 36 }, (_, i) => 6 + i / 2);

/** Date, start time (Pakistan time) and duration. `step` gives the title a checkout step number.
 *  `byDay`: the item has no hourly price, so anything under a day is charged as one day; say so instead of letting it surprise. */
export function WindowPicker({ value, onChange, step, byDay, allowHour, hoursNote }: {
  value: Win; onChange: (w: Win) => void; step?: boolean; byDay?: boolean;
  /** Only these start times are offered (e.g. when the branch is open). */
  allowHour?: (hour: number) => boolean;
  /** A line under the picker, such as the branch's hours for the chosen day. */
  hoursNote?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const id = useId();
  const offered = allowHour ? HOURS.filter(allowHour) : HOURS;
  // Keep a time that came from a link visible, unless it is one the branch is closed for.
  const hours = offered.includes(value.hour) || (allowHour && !allowHour(value.hour)) ? offered : [...offered, value.hour].sort((a, b) => a - b);
  const hourLabel = (h: number) =>
    new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(h), (h % 1) * 60)));

  return (
    <fieldset className="grid min-w-0 grid-cols-2 gap-3">
      <legend className={step ? "rs-step-title" : "mb-2 font-heading font-bold"}>{t("when.title")}</legend>
      <label className="col-span-2 min-w-0 text-xs font-medium text-muted">
        {t("when.date")}
        <input type="date" className={`${inputStyles} mt-1.5 font-normal text-ink`} min={pkToday()} value={value.date} onChange={(e) => e.target.value && onChange({ ...value, date: e.target.value })} />
      </label>
      <div className="min-w-0 text-xs font-medium text-muted">
        <label htmlFor={`${id}-time`}>{t("when.time")}</label>
        <div className="mt-1.5 text-sm font-normal text-ink">
          <AppSelect id={`${id}-time`} dir={locale === "ur" ? "rtl" : "ltr"} disabled={!hours.length}
            placeholder={hours.length ? undefined : t("when.closedShort")}
            value={hours.length ? String(value.hour) : undefined} onValueChange={(v) => onChange({ ...value, hour: Number(v) })}
            options={hours.map((h) => ({ value: String(h), label: hourLabel(h) }))} />
        </div>
      </div>
      <div className="min-w-0 text-xs font-medium text-muted">
        <label htmlFor={`${id}-length`}>{t("when.duration")}</label>
        <div className="mt-1.5 text-sm font-normal text-ink">
          <AppSelect id={`${id}-length`} dir={locale === "ur" ? "rtl" : "ltr"} value={String(value.minutes)} onValueChange={(v) => onChange({ ...value, minutes: Number(v) })}
            options={(DURATIONS.includes(value.minutes) ? DURATIONS : [...DURATIONS, value.minutes].sort((a, b) => a - b)).map((m) => ({ value: String(m), label: span(m, t) }))} />
        </div>
      </div>
      {hoursNote && <div className="col-span-2">{hoursNote}</div>}
      {byDay && value.minutes < 1440 && <p className="col-span-2 rounded-xl border border-pending/30 bg-pending-bg px-3 py-2 text-sm text-pending">{t("when.byDayNote")}</p>}
    </fieldset>
  );
}
