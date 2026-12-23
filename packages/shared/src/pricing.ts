import { isSoloPlan, type BillingMode, type Plan } from "./plans";

/**
 * What each tier costs, for display only.
 *
 * ⚠ The authority is Stripe. These figures exist so the app can show a price
 * next to a plan — a plans screen with no prices on it cannot be evaluated,
 * which is exactly how it shipped. Nothing here is charged: checkout resolves
 * the amount from the Stripe price id held in the Supabase secrets, so a figure
 * that drifts from Stripe is a copy bug, not a billing one.
 *
 * `provisional` marks a figure that has NOT been signed off. The solo tiers
 * come from the freelance scope document; the three company packages wait for
 * Karam and Sherehan to agree. Keep them in step with scripts/stripe-setup.mjs.
 */
export type PlanPrice = {
  /** Cost per month when billed monthly. null = not sold this way. */
  monthly: number | null;
  /** Cost for the whole year when paid upfront. null = not sold. */
  yearly: number | null;
  currency: "AED";
  /** True until the amount is confirmed against the Stripe price. */
  provisional: boolean;
};

const FREE: PlanPrice = { monthly: 0, yearly: 0, currency: "AED", provisional: false };

export const PLAN_PRICING: Record<Plan, PlanPrice> = {
  free: FREE,
  // Suggested on 23 Dec 2026, not agreed yet. Yearly is ten monthly payments.
  starter: { monthly: 149, yearly: 1490, currency: "AED", provisional: true },
  professional: { monthly: 499, yearly: 4990, currency: "AED", provisional: true },
  business: { monthly: 1299, yearly: 12990, currency: "AED", provisional: true },
  // Retired: no longer sold.
  basic: { monthly: 1499, yearly: 14990, currency: "AED", provisional: true },
  premium: { monthly: 2999, yearly: 29990, currency: "AED", provisional: true },
  // From "Freelance Recruiter Subscription — Product Scope", 17 Sep 2026.
  // Monthly only: the tier's selling point is that it has no term.
  solo_starter: { monthly: 299, yearly: null, currency: "AED", provisional: false },
  solo_growth: { monthly: 699, yearly: null, currency: "AED", provisional: false },
  solo_pro: { monthly: 1299, yearly: null, currency: "AED", provisional: false },
};

/** The amount a buyer is quoted for the given way of paying. */
export function priceFor(plan: Plan, mode: BillingMode): number | null {
  const price = PLAN_PRICING[plan];
  // Solo tiers have no 12-month term, so "upfront" does not apply to them.
  if (isSoloPlan(plan)) return price.monthly;
  return mode === "upfront" ? price.yearly : price.monthly;
}

export function formatAed(amount: number): string {
  return `AED ${amount.toLocaleString("en-US")}`;
}

/**
 * What paying for the year upfront saves against twelve monthly payments.
 * null when the tier is not sold both ways, or when upfront saves nothing.
 */
export function upfrontSaving(plan: Plan): number | null {
  const { monthly, yearly } = PLAN_PRICING[plan];
  if (monthly == null || yearly == null || monthly === 0) return null;
  const saving = monthly * 12 - yearly;
  return saving > 0 ? saving : null;
}
