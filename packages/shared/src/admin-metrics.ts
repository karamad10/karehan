import { PACKAGE_PLANS, isPackagePlan, planLabel, type PackagePlan, type Plan } from "./plans";

export type Segment = "all" | "seekers" | "employers";

/** Monthly and yearly list price for one tier. */
export type PlanPrices = { monthly: number; yearly: number };

/**
 * Prices per paid tier.
 *
 * This used to be a single {monthly, yearly} pair, because there was a single
 * paid tier. With Basic and Premium at different prices, pricing every paying
 * subscription the same way does not under-report by a little — it reports a
 * number that is wrong for every account on the other tier. A bare PlanPrices
 * is still accepted and applied to both tiers, so existing callers keep working
 * until real per-tier prices are configured.
 */
export type TierPrices = {
  basic: PlanPrices;
  premium: PlanPrices;
  /** The company packages on sale. */
  starter?: PlanPrices;
  professional?: PlanPrices;
  business?: PlanPrices;
  /** The three independent-recruiter tiers. Monthly only; `yearly` is 12x by default. */
  solo_starter?: PlanPrices;
  solo_growth?: PlanPrices;
  solo_pro?: PlanPrices;
};

/**
 * The two product families are reported separately.
 *
 * The freelance scope document asks for exactly this — "Triovate admin needs
 * visibility into individual-recruiter accounts, their bundle, usage, and
 * revenue — reported separately from employer-side revenue" — and the numbers
 * are not comparable anyway: one is a 12-month commitment, the other is a
 * monthly plan a recruiter can leave at the end of any month.
 */
const SOLO_TIERS = new Set(["solo_starter", "solo_growth", "solo_pro"]);

export function familyOf(plan: string | null | undefined): "company" | "solo" {
  return SOLO_TIERS.has(plan ?? "") ? "solo" : "company";
}

const PAYING = new Set(["active", "trialing"]);

function asTierPrices(prices: PlanPrices | TierPrices): TierPrices {
  return "basic" in prices ? prices : { basic: prices, premium: prices };
}

/** Legacy tier name, still possible on rows written before the bundle split. */
function tierOf(plan: string | null | undefined): keyof TierPrices {
  if (SOLO_TIERS.has(plan ?? "")) return plan as keyof TierPrices;
  if (isPackagePlan(plan as Plan)) return plan as PackagePlan;
  return plan === "premium" || plan === "pro" ? "premium" : "basic";
}

/**
 * Estimated MRR from active/trialing paid subs; yearly normalized to monthly.
 *
 * Note this reads `billing_cycle`, not `billing_mode`: the two agree (upfront is
 * yearly, installments is monthly) and `billing_cycle` is the column that
 * predates the split, so historical rows still compute.
 */
export function estimateMrr(
  subs: Array<{ status?: string | null; billing_cycle?: string | null; plan?: string | null }>,
  prices: PlanPrices | TierPrices,
  family?: "company" | "solo",
): number {
  const tiers = asTierPrices(prices);
  let mrr = 0;
  for (const s of subs) {
    if (!s.status || !PAYING.has(s.status)) continue;
    if (family && familyOf(s.plan) !== family) continue;
    // A package or solo tier with no configured price contributes nothing rather than
    // being priced as Basic, which is what the fallback would otherwise do.
    const p = tiers[tierOf(s.plan)];
    if (!p) continue;
    if (s.billing_cycle === "yearly") mrr += p.yearly / 12;
    else mrr += p.monthly;
  }
  return Math.round(mrr);
}

/** MRR split by product family, for the dashboard's revenue breakdown. */
export function mrrByFamily(
  subs: Array<{ status?: string | null; billing_cycle?: string | null; plan?: string | null }>,
  prices: PlanPrices | TierPrices,
): { company: number; solo: number; total: number } {
  const company = estimateMrr(subs, prices, "company");
  const solo = estimateMrr(subs, prices, "solo");
  return { company, solo, total: company + solo };
}

/** Paying subscriptions split by tier, for the dashboard's tier breakdown. */
export function countByTier(
  subs: Array<{ status?: string | null; plan?: string | null }>,
): Record<PackagePlan, number> & { basic: number; premium: number; solo: number; total: number } {
  const packages: Record<PackagePlan, number> = { starter: 0, professional: 0, business: 0 };
  let basic = 0;
  let premium = 0;
  let solo = 0;
  for (const s of subs) {
    if (!s.status || !PAYING.has(s.status)) continue;
    if (familyOf(s.plan) === "solo") solo += 1;
    else if (isPackagePlan(s.plan as Plan)) packages[s.plan as PackagePlan] += 1;
    else if (tierOf(s.plan) === "premium") premium += 1;
    else basic += 1;
  }
  const sold = PACKAGE_PLANS.reduce((sum, p) => sum + packages[p], 0);
  return { ...packages, basic, premium, solo, total: sold + basic + premium + solo };
}

/** "2 Starter · 1 Business": the plans somebody is on, in order. */
export function tierSummary(counts: ReturnType<typeof countByTier>): string {
  const parts = ([...PACKAGE_PLANS, "basic", "premium"] as const)
    .filter((p) => counts[p] > 0)
    .map((p) => `${counts[p]} ${planLabel(p)}`);
  if (counts.solo > 0) parts.push(`${counts.solo} Recruiter`);
  return parts.length ? parts.join(" · ") : "No paid plans yet";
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
