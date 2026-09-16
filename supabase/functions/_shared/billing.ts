/**
 * Price <-> tier mapping and 12-month term arithmetic.
 *
 * Shared by create-checkout-session, stripe-webhook and upgrade-subscription so
 * the three cannot drift. The webhook in particular MUST resolve the tier from
 * the price rather than the status: with two paid tiers, "active" no longer
 * tells you what the customer bought.
 *
 * Four prices must exist in Stripe and be set as Supabase secrets:
 *
 *   STRIPE_PRICE_BASIC_UPFRONT        recurring, interval = year
 *   STRIPE_PRICE_BASIC_INSTALLMENTS   recurring, interval = month
 *   STRIPE_PRICE_PREMIUM_UPFRONT      recurring, interval = year
 *   STRIPE_PRICE_PREMIUM_INSTALLMENTS recurring, interval = month
 *
 * Both modes are a fixed 12-month commitment; they differ only in how it is
 * paid. "upfront" is one yearly charge, so Stripe's own billing period already
 * IS the term. "installments" is twelve monthly charges, so the term has to be
 * tracked separately — Stripe's billing period there is one month.
 */

export type Tier = "basic" | "premium";
export type BillingMode = "upfront" | "installments";

export const TIERS: readonly Tier[] = ["basic", "premium"];
export const BILLING_MODES: readonly BillingMode[] = ["upfront", "installments"];

export const TERM_MONTHS = 12;

const PRICE_ENV: Record<Tier, Record<BillingMode, string>> = {
  basic: {
    upfront: "STRIPE_PRICE_BASIC_UPFRONT",
    installments: "STRIPE_PRICE_BASIC_INSTALLMENTS",
  },
  premium: {
    upfront: "STRIPE_PRICE_PREMIUM_UPFRONT",
    installments: "STRIPE_PRICE_PREMIUM_INSTALLMENTS",
  },
};

export function isTier(v: unknown): v is Tier {
  return typeof v === "string" && (TIERS as readonly string[]).includes(v);
}

export function isBillingMode(v: unknown): v is BillingMode {
  return typeof v === "string" && (BILLING_MODES as readonly string[]).includes(v);
}

/** Throws rather than returning undefined: a missing secret must fail loudly at checkout. */
export function priceIdFor(tier: Tier, mode: BillingMode): string {
  const key = PRICE_ENV[tier][mode];
  const value = Deno.env.get(key);
  if (!value) throw new Error(`missing Stripe price secret: ${key}`);
  return value;
}

/** Reverse lookup. null when the price is not one of ours (e.g. a legacy Pro price). */
export function resolvePrice(priceId: string | null | undefined): { tier: Tier; mode: BillingMode } | null {
  if (!priceId) return null;
  for (const tier of TIERS) {
    for (const mode of BILLING_MODES) {
      if (Deno.env.get(PRICE_ENV[tier][mode]) === priceId) return { tier, mode };
    }
  }
  return null;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const targetDay = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months, 1);
  // Clamp to the last day when the anchor day does not exist in the target
  // month (31 Jan + 1 month => 28/29 Feb), matching quota_window() in SQL.
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(targetDay, lastDay));
  return d;
}

function wholeMonthsBetween(from: Date, to: Date): number {
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12
    + (to.getUTCMonth() - from.getUTCMonth());
  if (addMonths(from, months) > to) months -= 1;
  return Math.max(0, months);
}

function unixToDate(seconds: number | null | undefined): Date | null {
  return typeof seconds === "number" ? new Date(seconds * 1000) : null;
}

/** Stripe moved period fields onto subscription items in later API versions. */
function periodEnd(sub: any): number | null {
  return sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end ?? null;
}
function periodStart(sub: any): number | null {
  return sub?.current_period_start ?? sub?.items?.data?.[0]?.current_period_start ?? null;
}

export type Term = { termStart: string | null; termEnd: string | null; currentPeriodEnd: string | null };

/**
 * The 12-month commitment window.
 *
 * Upfront: Stripe's yearly billing period is the term, so use it directly and
 * renewals roll it for free.
 *
 * Installments: the billing period is one month, so the term is derived from
 * the subscription's start date. A subscription that runs into a second year
 * advances to the next 12-month block rather than reporting a term that ended
 * in the past.
 */
export function computeTerm(sub: any, mode: BillingMode | null): Term {
  const cpEnd = unixToDate(periodEnd(sub));
  const currentPeriodEnd = cpEnd ? cpEnd.toISOString() : null;

  if (mode === "upfront") {
    const start = unixToDate(periodStart(sub));
    return {
      termStart: start ? start.toISOString() : null,
      termEnd: currentPeriodEnd,
      currentPeriodEnd,
    };
  }

  const started = unixToDate(sub?.start_date) ?? unixToDate(sub?.created);
  if (!started) return { termStart: null, termEnd: null, currentPeriodEnd };

  const elapsed = wholeMonthsBetween(started, new Date());
  const blocks = Math.floor(elapsed / TERM_MONTHS);
  const termStart = addMonths(started, blocks * TERM_MONTHS);
  const termEnd = addMonths(started, (blocks + 1) * TERM_MONTHS);
  return {
    termStart: termStart.toISOString(),
    termEnd: termEnd.toISOString(),
    currentPeriodEnd,
  };
}

export function tierLabel(tier: Tier): string {
  return tier === "premium" ? "Premium" : "Basic";
}
