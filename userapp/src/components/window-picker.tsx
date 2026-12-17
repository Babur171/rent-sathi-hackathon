"use client";
import { useI18n } from "./i18n-provider";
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
const HOURS = Array.from({ length: 36 }, (_, i) => 6 + i / 2);

/** Date, start time (Pakistan time) and duration. */
export function WindowPicker({ value, onChange }: { value: Win; onChange: (w: Win) => void }) {
  const { t, locale } = useI18n();
  const hourLabel = (h: number) =>
    new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-PK", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(h), (h % 1) * 60)));
  const box = "min-h-11 w-full rounded-md border border-line bg-surface px-2";
  return (
    <fieldset className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
      <legend className="mb-1 text-sm font-medium">{t("when.title")}</legend>
      <label className="col-span-2 min-w-0 text-xs text-muted sm:col-span-1">
        {t("when.date")}
        <input type="date" className={box} min={pkToday()} value={value.date} onChange={(e) => e.target.value && onChange({ ...value, date: e.target.value })} />
      </label>
      <label className="text-xs text-muted">
        {t("when.time")}
        <select className={box} value={value.hour} onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}>
          {(HOURS.includes(value.hour) ? HOURS : [...HOURS, value.hour].sort((a, b) => a - b)).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
        </select>
      </label>
      <label className="text-xs text-muted">
        {t("when.duration")}
        <select className={box} value={value.minutes} onChange={(e) => onChange({ ...value, minutes: Number(e.target.value) })}>
          {(DURATIONS.includes(value.minutes) ? DURATIONS : [...DURATIONS, value.minutes].sort((a, b) => a - b)).map((m) => <option key={m} value={m}>{span(m, t)}</option>)}
        </select>
      </label>
    </fieldset>
  );
}
