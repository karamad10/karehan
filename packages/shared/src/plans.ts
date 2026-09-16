/**
 * Subscription tiers (docs/specs/subscription-bundles.md).
 *
 * Three tiers: free, basic, premium. Basic and Premium are the two recruitment
 * bundles from the bundle spec; free is the unpaid entry tier that predates them
 * and still exists so an employer can post before paying.
 *
 * IMPORTANT — the tier is NOT derivable from the Stripe status any more.
 * It used to be (`active|trialing` => pro), because there was exactly one paid
 * price. With two paid tiers the status only says whether the subscription is
 * *live*; which tier it bought is carried by the Stripe price, recorded on the
 * `subscriptions.plan` column by the webhook. `effectivePlan()` therefore reads
 * the stored tier and uses the status only to decide whether it still counts.
 */

export const PLANS = ["free", "basic", "premium"] as const;
export type Plan = (typeof PLANS)[number];

/** How the 12-month term is paid. Both are a fixed 12-month commitment. */
export const BILLING_MODES = ["upfront", "installments"] as const;
export type BillingMode = (typeof BILLING_MODES)[number];

export type PlanLimits = {
  /** null = unlimited. Concurrently-active job posts. */
  maxActiveJobs: number | null;
  /** May mark an individual job listing as featured. */
  featuredAllowed: boolean;
  /** Org-wide "Featured Employer" badge + visibility boost across the platform. */
  featuredEmployerBadge: boolean;
  /** Maximum org members who can hold a login. */
  seats: number;
  /** Automated candidate response handling. */
  aiResponseManager: boolean;
  /** Assigned human point of contact. */
  dedicatedAccountManager: boolean;
};

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    maxActiveJobs: 2,
    featuredAllowed: false,
    featuredEmployerBadge: false,
    seats: 1,
    aiResponseManager: false,
    dedicatedAccountManager: false,
  },
  basic: {
    maxActiveJobs: null,
    // Bundle spec 1.2: Basic is "standard listing visibility
    // (non-featured/non-boosted)". Featuring a listing is a Premium capability.
    featuredAllowed: false,
    featuredEmployerBadge: false,
    seats: 2,
    aiResponseManager: false,
    dedicatedAccountManager: false,
  },
  premium: {
    maxActiveJobs: null,
    featuredAllowed: true,
    featuredEmployerBadge: true,
    seats: 4,
    aiResponseManager: true,
    dedicatedAccountManager: true,
  },
};

export const PAID_PLANS = ["basic", "premium"] as const satisfies readonly Plan[];

/** Statuses under which a purchased tier still entitles the account. */
const LIVE_STATUSES = ["trialing", "active"];

function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && (PLANS as readonly string[]).includes(value);
}

/**
 * The single rule used everywhere: the stored tier applies iff the Stripe
 * status is live; anything else falls back to free.
 *
 * `"pro"` is the pre-bundle tier name and still exists on rows written before
 * the Basic/Premium split. It maps to premium, not basic: pro carried unlimited
 * active jobs and featured listings, and silently taking those away from an
 * account that already had them would be a downgrade. The migration rewrites
 * those rows, so this is a safety net for anything in flight, not the path.
 */
export function effectivePlan(
  sub: { status?: string | null; plan?: string | null } | null | undefined,
): Plan {
  if (!sub?.status || !LIVE_STATUSES.includes(sub.status)) return "free";
  if (sub.plan === "pro") return "premium";
  return isPlan(sub.plan) ? sub.plan : "free";
}

export function planLabel(plan: Plan): string {
  switch (plan) {
    case "free": return "Free";
    case "basic": return "Basic";
    case "premium": return "Premium";
  }
}

export function canFeature(plan: Plan): boolean {
  return PLAN_LIMITS[plan].featuredAllowed;
}

/** null = unlimited */
export function activeJobLimit(plan: Plan): number | null {
  return PLAN_LIMITS[plan].maxActiveJobs;
}

export function seatLimit(plan: Plan): number {
  return PLAN_LIMITS[plan].seats;
}

export function hasFeaturedEmployerBadge(plan: Plan): boolean {
  return PLAN_LIMITS[plan].featuredEmployerBadge;
}

export function hasAiResponseManager(plan: Plan): boolean {
  return PLAN_LIMITS[plan].aiResponseManager;
}

export function hasDedicatedAccountManager(plan: Plan): boolean {
  return PLAN_LIMITS[plan].dedicatedAccountManager;
}

/** Tiers a given plan can move up to. Downgrades happen at renewal, not mid-term. */
export function upgradeTargets(plan: Plan): Plan[] {
  switch (plan) {
    case "free": return ["basic", "premium"];
    case "basic": return ["premium"];
    case "premium": return [];
  }
}
