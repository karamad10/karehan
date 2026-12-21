// The team works in Gulf time; show dates there, written out ("21 Dec 2026") so they can't be misread.
const TZ = "Asia/Dubai";

export const fmtDate = (s: string | null) =>
  s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }) : "—";

export const fmtDateTime = (s: string | null) =>
  s
    ? new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ })
    : "—";

/** "just now", "3 hours ago", "yesterday", "5 days ago", then the date. */
export function fmtAgo(s: string | null, now = Date.now()): string {
  if (!s) return "—";
  const mins = Math.round((now - new Date(s).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  return fmtDate(s);
}

export const fmtMoney = (n: number) => `SAR ${n.toLocaleString("en-GB")}`;

/** "Good morning" etc., by Gulf time. */
export function greeting(now = new Date()): string {
  const hour = Number(now.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: TZ }));
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export const ROLE_LABEL: Record<string, string> = { job_seeker: "Job seeker", employer: "Employer", admin: "Admin" };
