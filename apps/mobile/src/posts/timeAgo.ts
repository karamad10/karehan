/**
 * Compact age of a feed item: "now", "5m", "2h", "3d", "6w", then a date.
 *
 * The feed used to print `new Date(created_at).toLocaleDateString()` on every
 * post — "27/8/2026" — which is the least useful form of the information in a
 * reverse-chronological list, and the widest.
 *
 * `now` is injectable so this is testable without freezing the clock.
 */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.floor((now - then) / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  return new Date(then).toLocaleDateString();
}
