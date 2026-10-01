import type { Language } from "../i18n/translations";
import { DATE_TIME, formatDate } from "../lib/formatDate";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Every fixed title the server writes today (SQL triggers, stripe-webhook). Each is its own key. */
export const SERVER_NOTIFICATION_TITLES = [
  "New applicant", "Application update", "New job for you", "You're invited to apply",
  "Interview scheduled", "Allowance used up", "Allowance running low", "Top-up added",
  "Subscription ending", "Subscription ended", "Payment failed",
] as const;

type NotificationLike = { type?: string | null; title?: string | null; body?: string | null; data?: unknown };

/**
 * Notification titles are written in English by SQL triggers and edge
 * functions (the server has no per-user language yet). Most are fixed phrases
 * and are their own translation key; the few that carry a value are matched
 * here and re-rendered as an interpolated key. Anything unrecognised is shown
 * as sent.
 */
const TITLE_PATTERNS: { re: RegExp; render: (m: RegExpMatchArray, t: Translate) => string }[] = [
  { re: /^(.+) invited you to their team$/, render: (m, t) => t("{company} invited you to their team", { company: m[1]! }) },
  { re: /^1 new job match$/, render: (_m, t) => t("1 new job match") },
  { re: /^(\d+) new job matches$/, render: (m, t) => t("{count} new job matches", { count: m[1]! }) },
  { re: /^1 candidate match$/, render: (_m, t) => t("1 candidate match") },
  { re: /^(\d+) candidate matches$/, render: (m, t) => t("{count} candidate matches", { count: m[1]! }) },
  { re: /^You're on (.+)$/, render: (m, t) => t("You're on {plan}", { plan: t(m[1]!) }) },
];

export function notificationTitle(n: NotificationLike, t: Translate): string {
  const title = n.title ?? "";
  for (const { re, render } of TITLE_PATTERNS) {
    const m = title.match(re);
    if (m) return render(m, t);
  }
  return t(title);
}

/**
 * The interview notification's body, with the time re-rendered in the device's
 * own zone and the app's language.
 *
 * The server writes "Senior Accountant · Dec 01, 19:00 Asia/Damascus" — already
 * in the seeker's zone, which is what a push notification shows. In the app we
 * have the exact instant (`data.scheduledAt`), so the time is formatted locally
 * instead: right even if the stored zone is stale, and in Arabic when the app
 * is. The job title is everything before the last " · " (titles can contain one).
 */
export function notificationBody(n: NotificationLike, language: Language): string {
  const body = n.body ?? "";
  const scheduledAt = (n.data as { scheduledAt?: unknown } | null | undefined)?.scheduledAt;
  if (n.type !== "interview_scheduled" || typeof scheduledAt !== "string") return body;
  const when = formatDate(scheduledAt, language, DATE_TIME);
  if (!when) return body;
  const cut = body.lastIndexOf(" · ");
  const jobTitle = cut === -1 ? "" : body.slice(0, cut);
  return jobTitle ? `${jobTitle} · ${when}` : when;
}
