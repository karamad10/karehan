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
