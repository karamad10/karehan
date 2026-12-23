/**
 * Subscription tiers (docs/specs/subscription-bundles.md).
 *
 * A company can be on Free or buy Starter, Professional or Business. Basic and
 * Premium are retired: they stay here because existing accounts keep them, but
 * nobody can buy them (`plansFor` does not offer them, checkout refuses them).
 *
 * IMPORTANT — the tier is NOT derivable from the Stripe status any more.
 * It used to be (`active|trialing` => pro), because there was exactly one paid
 * price. With two paid tiers the status only says whether the subscription is
 * *live*; which tier it bought is carried by the Stripe price, recorded on the
 * `subscriptions.plan` column by the webhook. `effectivePlan()` therefore reads
 * the stored tier and uses the status only to decide whether it still counts.
 */

export const PLANS = [
  "free",
  "starter",
  "professional",
  "business",
  "basic",
  "premium",
  "solo_starter",
  "solo_growth",
  "solo_pro",
] as const;
export type Plan = (typeof PLANS)[number];

/** The company packages on sale. Monthly can stop any month; yearly is paid once. */
export const PACKAGE_PLANS = ["starter", "professional", "business"] as const;
export type PackagePlan = (typeof PACKAGE_PLANS)[number];

export function isPackagePlan(plan: Plan): plan is PackagePlan {
  return (PACKAGE_PLANS as readonly string[]).includes(plan);
}

/**
 * The two product families.
 *
 * "company" is sold to an employer with a team
 * (docs/specs/subscription-bundles.md). "solo" is the monthly subscription sold
 * to an independent recruiter (docs/specs/freelance-recruiter-subscription.md):
 * one seat, search-and-unlock only, no job posting, and — unlike the bundles —
 * cancellable at the end of any month.
 *
 * Both families run on the same entitlement machinery: an individual recruiter
 * gets a one-member organization like every other employer, so credits, quota
 * windows, warnings and RLS are the code that already exists rather than a
 * second copy of it. `free` belongs to the company family because that is what
 * an unpaid account can grow into.
 */
export const SOLO_PLANS = ["solo_starter", "solo_growth", "solo_pro"] as const;
export type SoloPlan = (typeof SOLO_PLANS)[number];

export type PlanFamily = "company" | "solo";

export function isSoloPlan(plan: Plan): plan is SoloPlan {
  return (SOLO_PLANS as readonly string[]).includes(plan);
}

export function planFamily(plan: Plan): PlanFamily {
  return isSoloPlan(plan) ? "solo" : "company";
}

/** How an account identifies itself. Mirrors `employer_profiles.account_kind`. */
export const ACCOUNT_KINDS = ["company", "individual"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/** The tiers offered to each kind of account. */
export function plansFor(kind: AccountKind): Plan[] {
  return kind === "individual" ? [...SOLO_PLANS] : ["free", ...PACKAGE_PLANS];
}

/**
 * How a plan is paid: "upfront" is once a year, "installments" is monthly.
 * On the retired bundles monthly still meant a 12-month contract; on the
 * packages it does not, and the stored billing mode is null.
 */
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
  /**
   * May publish job listings at all.
   *
   * False for every solo tier: the freelance spec is explicit that the tier is
   * "search-and-unlock only" and that posting requires upgrading to a company
   * account. Expressed as its own flag rather than as `maxActiveJobs: 0`,
   * because 0 reads as "your plan is full" when the truth is "your plan does
   * not include this at all".
   */
  canPostJobs: boolean;
  /**
   * Months of unused allowance an unspent balance carries into the next window.
   * 0 = use it or lose it (every company bundle; the spec says so outright).
   */
  rolloverMonths: number;
};

const SOLO_LIMITS: Omit<PlanLimits, "rolloverMonths"> = {
  // Search-and-unlock only.
  maxActiveJobs: 0,
  canPostJobs: false,
  featuredAllowed: false,
  featuredEmployerBadge: false,
  // "Single seat only — no team invites, no multi-user roles."
  seats: 1,
  aiResponseManager: false,
  dedicatedAccountManager: false,
};

const PACKAGE_LIMITS: Omit<PlanLimits, "maxActiveJobs" | "seats"> = {
  canPostJobs: true,
  featuredAllowed: false,
  featuredEmployerBadge: false,
  aiResponseManager: false,
  dedicatedAccountManager: false,
  rolloverMonths: 0,
};

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: { ...PACKAGE_LIMITS, maxActiveJobs: 2, seats: 1 },
  starter: { ...PACKAGE_LIMITS, maxActiveJobs: 3, seats: 1 },
  professional: { ...PACKAGE_LIMITS, maxActiveJobs: 10, seats: 3 },
  business: { ...PACKAGE_LIMITS, maxActiveJobs: 25, seats: 5 },
  basic: {
    maxActiveJobs: null,
    canPostJobs: true,
    // Bundle spec 1.2: Basic is "standard listing visibility
    // (non-featured/non-boosted)". Featuring a listing is a Premium capability.
    featuredAllowed: false,
    featuredEmployerBadge: false,
    seats: 2,
    aiResponseManager: false,
    dedicatedAccountManager: false,
    // "Credits reset monthly; unused credits do not roll over" (spec 1.1).
    rolloverMonths: 0,
  },
  premium: {
    maxActiveJobs: null,
    canPostJobs: true,
    featuredAllowed: true,
    featuredEmployerBadge: true,
    seats: 4,
    aiResponseManager: true,
    dedicatedAccountManager: true,
    rolloverMonths: 0,
  },
  // Freelance spec §"Subscription structure": Starter has no rollover, Growth
  // and Pro carry one month.
  solo_starter: { ...SOLO_LIMITS, rolloverMonths: 0 },
  solo_growth: { ...SOLO_LIMITS, rolloverMonths: 1 },
  solo_pro: { ...SOLO_LIMITS, rolloverMonths: 1 },
};

export const PAID_PLANS = [...PACKAGE_PLANS, "basic", "premium", ...SOLO_PLANS] as const satisfies readonly Plan[];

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
    case "starter": return "Starter";
    case "professional": return "Professional";
    case "business": return "Business";
    case "basic": return "Basic";
    case "premium": return "Premium";
    case "solo_starter": return "Starter";
    case "solo_growth": return "Growth";
    case "solo_pro": return "Pro";
  }
}

export function canPostJobs(plan: Plan): boolean {
  return PLAN_LIMITS[plan].canPostJobs;
}

export function rolloverMonths(plan: Plan): number {
  return PLAN_LIMITS[plan].rolloverMonths;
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

/**
 * Tiers a given plan can move to.
 *
 * Up is always possible; see `downgradeTargets` for down. The retired Basic and
 * Premium move nowhere: they are not for sale.
 *
 * The two families never appear in each other's lists. Moving between them is
 * a different act (a solo recruiter *converting* to a company account), not a
 * tier change, and it goes through `convert_to_company_account`.
 */
export function upgradeTargets(plan: Plan): Plan[] {
  switch (plan) {
    case "free": return [...PACKAGE_PLANS];
    case "starter": return ["professional", "business"];
    case "professional": return ["business"];
    case "business":
    case "basic":
    case "premium": return [];
    case "solo_starter": return ["solo_growth", "solo_pro"];
    case "solo_growth": return ["solo_pro"];
    case "solo_pro": return [];
  }
}

/**
 * Plans a monthly subscriber may drop to mid-cycle, prorated. A package paid
 * for the year waits for its renewal. Mirrors `moveRefusal()` on the server.
 */
export function downgradeTargets(plan: Plan, mode: BillingMode | null = null): Plan[] {
  if (isPackagePlan(plan) && mode === "upfront") return [];
  switch (plan) {
    case "professional": return ["starter"];
    case "business": return ["starter", "professional"];
    case "solo_growth": return ["solo_starter"];
    case "solo_pro": return ["solo_starter", "solo_growth"];
    default: return [];
  }
}
