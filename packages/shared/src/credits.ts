/**
 * Subscription & Credits (docs/specs/employer-mobile-app.md, Section 8).
 *
 * Four metered balances per employer, each rendered as a `used / total` dial
 * gauge. Balances live in `public.employer_credits` and are only ever mutated
 * by the `consume_credit()` RPC — see
 * supabase/migrations/20260829122000_employer_credits.sql.
 *
 * The spec assigns each gauge a literal colour (gold / emerald / purple / blue).
 * Those are NOT used verbatim: this codebase renders from semantic theme tokens
 * so the palette stays correct in light, dark, and both role themes. Each type
 * instead names the semantic token whose role matches the spec's intent.
 */
export const CREDIT_TYPES = ["job", "cv_search", "ai", "assessment"] as const;
export type CreditType = (typeof CREDIT_TYPES)[number];

/**
 * Semantic theme-token key backing each gauge arc.
 *
 * `accent` is deliberately NOT a member: it is the Featured/Premium colour and
 * is reserved for that badge alone. A credit balance is not a paid upsell, and
 * painting one dial orange made it read as one.
 */
export type CreditTone = "primaryDeep" | "success" | "primary" | "slate";

export type CreditBalance = {
  credit_type: CreditType;
  used: number;
  total: number;
  period_end?: string | null;
};

export function creditLabel(type: CreditType): string {
  switch (type) {
    case "job": return "Job Credits";
    case "cv_search": return "CV Search Credits";
    case "ai": return "AI Credits";
    case "assessment": return "Assessment Credits";
  }
}

/** Spec colour -> semantic token. gold->primaryDeep, emerald->success, purple->primary, blue->slate. */
export function creditTone(type: CreditType): CreditTone {
  switch (type) {
    case "job": return "primaryDeep";
    case "cv_search": return "success";
    case "ai": return "primary";
    case "assessment": return "slate";
  }
}

/** Fraction of the allowance consumed, clamped to 0..1. `total = 0` reads as full. */
export function creditFraction(balance: Pick<CreditBalance, "used" | "total">): number {
  if (!balance.total || balance.total <= 0) return balance.used > 0 ? 1 : 0;
  return Math.max(0, Math.min(1, balance.used / balance.total));
}

export function creditsRemaining(balance: Pick<CreditBalance, "used" | "total">): number {
  return Math.max(0, balance.total - balance.used);
}

export function hasCredits(balance: Pick<CreditBalance, "used" | "total"> | undefined, amount = 1): boolean {
  if (!balance) return false;
  return creditsRemaining(balance) >= amount;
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
