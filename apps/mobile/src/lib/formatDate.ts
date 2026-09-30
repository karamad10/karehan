import type { Language } from "../i18n/translations";

export const DATE_SHORT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
export const DAY_MONTH: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
export const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
};
export const TIME_ONLY: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };

/**
 * Formats a date in the app's language, not the device's. `toLocaleDateString()`
 * with no locale follows the phone, so an Arabic UI on an English phone printed
 * "Sep 30, 2026". Explicit components (not dateStyle/timeStyle) keep Hermes happy.
 */
export function formatDate(
  value: string | number | Date | null | undefined,
  language: Language,
  opts: Intl.DateTimeFormatOptions = DATE_SHORT,
): string {
  if (value === null || value === undefined || value === "") return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en-GB", opts).format(d);
}
