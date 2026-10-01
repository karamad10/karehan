import { translate } from "../i18n/translate";
import type { Language } from "../i18n/translations";
import { formatDate } from "../lib/formatDate";

/**
 * Compact age of a feed item: "now", "5m", "2h", "3d", "6w", then a date.
 *
 * The feed used to print `new Date(created_at).toLocaleDateString()` on every
 * post — "27/8/2026" — which is the least useful form of the information in a
 * reverse-chronological list, and the widest.
 *
 * Returns a translation key and its value rather than a finished string: "5m"
 * glued together in English has no Arabic entry. `formatTimeAgo` renders it.
 * `null` means "older than a month — show the date".
 *
 * `now` is injectable so this is testable without freezing the clock.
 */
export function timeAgo(iso: string, now: number = Date.now()): { key: string; vars?: { n: number } } | null {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return { key: "" };
  const seconds = Math.max(0, Math.floor((now - then) / 1000));
  if (seconds < 60) return { key: "now" };
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return { key: "{n}m", vars: { n: minutes } };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { key: "{n}h", vars: { n: hours } };
  const days = Math.floor(hours / 24);
  if (days < 7) return { key: "{n}d", vars: { n: days } };
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return { key: "{n}w", vars: { n: weeks } };
  return null;
}

/** `timeAgo` rendered in the app's language: "5m" / «منذ 5 د», or the date. */
export function formatTimeAgo(iso: string, language: Language, now: number = Date.now()): string {
  const ago = timeAgo(iso, now);
  if (!ago) return formatDate(iso, language);
  return ago.key ? translate(language, ago.key, ago.vars) : "";
}
