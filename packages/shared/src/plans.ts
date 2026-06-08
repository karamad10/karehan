export type Plan = "free" | "pro";

export const PLAN_LIMITS: Record<Plan, { maxActiveJobs: number | null; featuredAllowed: boolean }> = {
  free: { maxActiveJobs: 2, featuredAllowed: false },
  pro: { maxActiveJobs: null, featuredAllowed: true },
};

/** The single rule used everywhere: Pro iff the Stripe status is trialing or active. */
export function effectivePlan(sub: { status?: string | null } | null | undefined): Plan {
  const status = sub?.status;
  return status === "trialing" || status === "active" ? "pro" : "free";
}

export function canFeature(plan: Plan): boolean {
  return PLAN_LIMITS[plan].featuredAllowed;
}

/** null = unlimited */
export function activeJobLimit(plan: Plan): number | null {
  return PLAN_LIMITS[plan].maxActiveJobs;
}
