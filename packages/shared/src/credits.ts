/**
 * Metered balances (docs/specs/subscription-bundles.md).
 *
 * Balances live in `public.employer_credits` and are only ever mutated by the
 * `consume_credit()` RPC — see
 * supabase/migrations/20260916*_subscription_bundles.sql.
 *
 * Two things here are load-bearing and easy to get wrong:
 *
 *  1. RESET PERIOD IS PER TYPE, NOT GLOBAL. The bundle spec meters CV *search*
 *     monthly ("2,000 per month, credits reset monthly") but meters CV views,
 *     job postings and outreach emails across the whole 12-month term. A single
 *     global period cannot express that, so each type declares its own.
 *
 *  2. `total: null` MEANS UNLIMITED, NOT ZERO. Premium has unlimited CV search
 *     and CV summary views. Every helper below treats null as "never runs out";
 *     a `0` total still means a hard zero allowance (how free is denied
 *     assessments). Conflating the two would either give away Premium features
 *     for free or lock Premium users out of what they paid for.
 */
export const CREDIT_TYPES = [
  "job",
  "cv_search",
  "cv_view",
  "cv_summary",
  "outreach_email",
  "ai",
  "assessment",
] as const;
export type CreditType = (typeof CREDIT_TYPES)[number];

/** Window each balance resets on. Anchored to the subscription term, not the calendar. */
export type CreditPeriod = "month" | "year";

export const CREDIT_PERIODS: Record<CreditType, CreditPeriod> = {
  job: "year",
  cv_search: "month",
  cv_view: "year",
  cv_summary: "month",
  outreach_email: "year",
  ai: "month",
  assessment: "month",
};

/**
 * Semantic theme-token key backing each gauge arc.
 *
 * `accent` is deliberately NOT a member: it is the Featured/Premium colour and
 * is reserved for that badge alone. A credit balance is not a paid upsell, and
 * painting one dial orange made it read as one.
 */
export type CreditTone = "primaryDeep" | "success" | "successDeep" | "primary" | "slate";

export type CreditBalance = {
  credit_type: CreditType;
  used: number;
  /** This window's plan allowance. null = unlimited. */
  total: number | null;
  /**
   * Unused allowance carried in from the previous window, on a plan that allows
   * it (the solo Growth and Pro tiers carry one month; no company bundle does).
   */
  carried?: number;
  /**
   * Pay-as-you-go top-ups. Never reset by a window roll — they were bought
   * outright, and expiring them at a month boundary would be taking back
   * something paid for.
   */
  purchased?: number;
  period_start?: string | null;
  period_end?: string | null;
};

/**
 * What a spend is actually measured against.
 *
 * Mirrors `public.credit_ceiling()`. Unlimited stays unlimited: adding a
 * top-up to a balance that never runs out is meaningless, not an error.
 */
export function creditCeiling(
  balance: Pick<CreditBalance, "total" | "carried" | "purchased">,
): number | null {
  if (balance.total === null) return null;
  return balance.total + (balance.carried ?? 0) + (balance.purchased ?? 0);
}

export function creditLabel(type: CreditType): string {
  switch (type) {
    case "job": return "Job Postings";
    case "cv_search": return "CV Search Credits";
    case "cv_view": return "CV Views & Downloads";
    case "cv_summary": return "CV Summary Views";
    case "outreach_email": return "Candidate Outreach Emails";
    case "ai": return "AI Credits";
    case "assessment": return "Assessment Credits";
  }
}

/** Short qualifier for the reset cadence, for use under a gauge. */
export function creditPeriodLabel(type: CreditType): string {
  return CREDIT_PERIODS[type] === "month" ? "per month" : "per year";
}

/** A window longer than this is a yearly one. Comfortably clear of a 31-day month. */
const MONTH_WINDOW_MAX_DAYS = 45;

/**
 * The cadence THIS balance actually resets on.
 *
 * `CREDIT_PERIODS` is the company-bundle default, but the period is stored per
 * (plan, credit_type): the solo tiers meter CV downloads monthly where the
 * bundles meter them across the 12-month term. Reading it off the row's own
 * window keeps the label honest for both, and falls back to the static map when
 * the row has no window yet.
 */
export function creditPeriodOf(
  balance: Pick<CreditBalance, "credit_type" | "period_start" | "period_end">,
): CreditPeriod {
  const start = balance.period_start ? Date.parse(balance.period_start) : NaN;
  const end = balance.period_end ? Date.parse(balance.period_end) : NaN;
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return CREDIT_PERIODS[balance.credit_type];
  }
  return end - start <= MONTH_WINDOW_MAX_DAYS * 86_400_000 ? "month" : "year";
}

export function creditPeriodLabelOf(
  balance: Pick<CreditBalance, "credit_type" | "period_start" | "period_end">,
): string {
  return creditPeriodOf(balance) === "month" ? "per month" : "per year";
}

export function creditTone(type: CreditType): CreditTone {
  switch (type) {
    case "job": return "primaryDeep";
    case "cv_search": return "success";
    case "cv_view": return "successDeep";
    case "cv_summary": return "slate";
    case "outreach_email": return "primary";
    case "ai": return "primary";
    case "assessment": return "slate";
  }
}

export function isUnlimited(balance: Pick<CreditBalance, "total"> | undefined): boolean {
  return balance?.total === null;
}

/**
 * Fraction of the allowance consumed, clamped to 0..1.
 *
 * Unlimited reads as 0 (an arc that never fills). `total = 0` reads as full,
 * because a zero allowance is entirely spent the moment it is touched.
 */
export function creditFraction(
  balance: Pick<CreditBalance, "used" | "total" | "carried" | "purchased">,
): number {
  const ceiling = creditCeiling(balance);
  if (ceiling === null) return 0;
  if (ceiling <= 0) return balance.used > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, balance.used / ceiling));
}

/** Infinity for unlimited, so comparisons against a required amount just work. */
export function creditsRemaining(
  balance: Pick<CreditBalance, "used" | "total" | "carried" | "purchased">,
): number {
  const ceiling = creditCeiling(balance);
  if (ceiling === null) return Infinity;
  return Math.max(0, ceiling - balance.used);
}

export function hasCredits(
  balance: Pick<CreditBalance, "used" | "total" | "carried" | "purchased"> | undefined,
  amount = 1,
): boolean {
  if (!balance) return false;
  return creditsRemaining(balance) >= amount;
}

/**
 * Thresholds at which the account is warned (bundle spec, section 3:
 * "notify users when approaching quota limits (e.g., 80% and 100%)").
 * Unlimited balances never cross one.
 */
export const QUOTA_WARN_THRESHOLDS = [0.8, 1] as const;

export function crossedThreshold(
  before: Pick<CreditBalance, "used" | "total" | "carried" | "purchased">,
  after: Pick<CreditBalance, "used" | "total" | "carried" | "purchased">,
): number | null {
  if (creditCeiling(after) === null) return null;
  const from = creditFraction(before);
  const to = creditFraction(after);
  // Highest threshold newly crossed, so a single large spend that jumps
  // straight past 80% to 100% warns once, at 100%, not twice.
  for (const t of [...QUOTA_WARN_THRESHOLDS].reverse()) {
    if (from < t && to >= t) return t;
  }
  return null;
}

/**
 * Credit cost per AI Recruiter Assistant feature (Section 4: "each feature
 * opens a dedicated generator flow with its own credit cost shown before
 * confirm"). The spec does not state the costs — these are placeholders
 * pending pricing sign-off, kept in one place so they are cheap to change.
 */
// Candidate Ranking is the fifth feature the spec lists for Section 4, and it is
// deliberately NOT here. It is free: it is the existing TalentAi weekly-matching
// pipeline (`ai-run-match`), reached from the dashboard's "Ask AI" CTA via
// /(employer)/matches — not a paid on-demand generator like the four below.
//
// It used to be listed with a cost of 5 credits and a "Candidate Ranking" label,
// which read as a sixth generator waiting to be wired up. Following that pattern
// would have produced a 400: `ai-recruiter-assist` never had a dispatch case for
// it, on purpose. The same explanation lives beside that function's COST table —
// keep the two in step.
export const AI_FEATURES = [
  "job_description",
  "candidate_summary",
  "interview_questions",
  "offer_letter",
] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

/**
 * Pay-as-you-go top-up packs (freelance spec: "buy extra searches/unlocks
 * without upgrading tiers").
 *
 * Pack SIZES are product decisions and live here; the PRICES live in Stripe,
 * one price id per pack, resolved by `supabase/functions/_shared/billing.ts`.
 * Keeping them apart is deliberate: changing what a pack contains must not mean
 * editing a price, and changing a price must not mean a deploy.
 */
export const TOPUP_PACKS = [
  { id: "search_25", creditType: "cv_search", amount: 25 },
  { id: "unlock_25", creditType: "cv_summary", amount: 25 },
  { id: "download_25", creditType: "cv_view", amount: 25 },
] as const satisfies readonly { id: string; creditType: CreditType; amount: number }[];

export type TopupPack = (typeof TOPUP_PACKS)[number];
export type TopupPackId = TopupPack["id"];

export function topupPack(id: string): TopupPack | undefined {
  return TOPUP_PACKS.find((pack) => pack.id === id);
}

export function topupPackLabel(pack: TopupPack): string {
  return `${pack.amount} ${creditLabel(pack.creditType)}`;
}

export const AI_FEATURE_COST: Record<AiFeature, number> = {
  job_description: 2,
  candidate_summary: 1,
  interview_questions: 2,
  offer_letter: 3,
};

export function aiFeatureLabel(feature: AiFeature): string {
  switch (feature) {
    case "job_description": return "Job Description Generator";
    case "candidate_summary": return "Candidate Summary Generator";
    case "interview_questions": return "Interview Question Generator";
    case "offer_letter": return "Offer Letter Generator";
  }
}
