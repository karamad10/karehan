export type Segment = "all" | "seekers" | "employers";
export type PlanPrices = { monthly: number; yearly: number };

const PAYING = new Set(["active", "trialing"]);

/** Estimated MRR from active/trialing Pro subs; yearly normalized to a monthly figure. */
export function estimateMrr(
  subs: Array<{ status?: string | null; billing_cycle?: string | null }>,
  prices: PlanPrices,
): number {
  let mrr = 0;
  for (const s of subs) {
    if (!s.status || !PAYING.has(s.status)) continue;
    if (s.billing_cycle === "yearly") mrr += prices.yearly / 12;
    else mrr += prices.monthly;
  }
  return Math.round(mrr);
}

export function summarizeByStatus<K extends string>(
  rows: Array<Record<K, string | null | undefined>>,
  key: K,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const v = r[key];
    if (!v) continue;
    out[v] = (out[v] ?? 0) + 1;
  }
  return out;
}

export function segmentRoles(segment: Segment): Array<"job_seeker" | "employer"> {
  if (segment === "seekers") return ["job_seeker"];
  if (segment === "employers") return ["employer"];
  return ["job_seeker", "employer"];
}

const DAY_MS = 86_400_000;
const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type DayBucket = { date: string; count: number };

/**
 * Buckets timestamped rows into a dense per-day series for the last `days` days
 * (ending today, UTC), zero-filling empty days so charts render a continuous
 * line. Rows outside the window are ignored.
 */
export function bucketByDay(
  rows: Array<{ created_at?: string | null }>,
  days: number,
  now: number = Date.now(),
): DayBucket[] {
  const startMs = new Date(dayKey(now)).getTime() - (days - 1) * DAY_MS;
  const counts = new Map<string, number>();
  const out: DayBucket[] = [];
  for (let i = 0; i < days; i++) {
    const key = dayKey(startMs + i * DAY_MS);
    counts.set(key, 0);
    out.push({ date: key, count: 0 });
  }
  for (const r of rows) {
    if (!r.created_at) continue;
    const key = r.created_at.slice(0, 10);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return out.map((b) => ({ date: b.date, count: counts.get(b.date) ?? 0 }));
}

export type Trend = { pct: number; dir: "up" | "down" | "flat" };

/** Percentage change of `current` vs `previous`, with direction. */
export function trendDelta(current: number, previous: number): Trend {
  if (previous === 0) return { pct: current > 0 ? 100 : 0, dir: current > 0 ? "up" : "flat" };
  const raw = Math.round(((current - previous) / previous) * 100);
  return { pct: Math.abs(raw), dir: raw > 0 ? "up" : raw < 0 ? "down" : "flat" };
}

export type LabelCount = { label: string; count: number };

/** Top-N values of a column, descending, with a fallback label for blanks. */
export function topCounts<K extends string>(
  rows: Array<Record<K, string | null | undefined>>,
  key: K,
  n = 5,
  fallback = "Uncategorized",
): LabelCount[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const label = (r[key] ?? "").toString().trim() || fallback;
    m.set(label, (m.get(label) ?? 0) + 1);
  }
  return [...m.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/** Sum of the counts in a day series. */
export function sumBuckets(buckets: DayBucket[]): number {
  return buckets.reduce((acc, b) => acc + b.count, 0);
}
