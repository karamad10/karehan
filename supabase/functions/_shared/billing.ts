/**
 * Price <-> tier mapping and 12-month term arithmetic.
 *
 * Shared by create-checkout-session, stripe-webhook and upgrade-subscription so
 * the three cannot drift. The webhook in particular MUST resolve the tier from
 * the price rather than the status: with two paid tiers, "active" no longer
 * tells you what the customer bought.
 *
 * What a company can buy: Starter, Professional and Business. Six prices must
 * exist in Stripe and be set as Supabase secrets:
 *
 *   STRIPE_PRICE_<PACKAGE>_YEARLY   recurring, interval = year
 *   STRIPE_PRICE_<PACKAGE>_MONTHLY  recurring, interval = month
 *
 * Yearly is one payment and the year is the term. Monthly has NO term: it can
 * be cancelled at the end of any month, so its stored billing mode is null.
 *
 * Basic and Premium are retired: nobody can buy them, but a subscription that
 * is already on one still resolves. For those, "installments" meant twelve
 * monthly charges inside a fixed 12-month term.
 */

export type Tier = "basic" | "premium";
export type BillingMode = "upfront" | "installments";

/**
 * The independent-recruiter tiers
 * (docs/specs/freelance-recruiter-subscription.md).
 *
 * A different product, not a fourth bundle: billed monthly, one seat, no
 * 12-month commitment, and therefore no billing mode to choose. Kept in the
 * same module so a price id resolves to exactly one tier across both families.
 */
export type SoloTier = "solo_starter" | "solo_growth" | "solo_pro";
export const SOLO_TIERS: readonly SoloTier[] = ["solo_starter", "solo_growth", "solo_pro"];

/** The company packages on sale. */
export type PackageTier = "starter" | "professional" | "business";
export const PACKAGE_TIERS: readonly PackageTier[] = ["starter", "professional", "business"];

export type AnyTier = Tier | SoloTier | PackageTier;
/** What checkout accepts: everything except the retired Basic and Premium. */
export type SellableTier = PackageTier | SoloTier;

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

/** "installments" is the app's name for "paid monthly"; a package has no 12-month term then. */
const PACKAGE_PRICE_ENV: Record<PackageTier, Record<BillingMode, string>> = {
  starter: { upfront: "STRIPE_PRICE_STARTER_YEARLY", installments: "STRIPE_PRICE_STARTER_MONTHLY" },
  professional: { upfront: "STRIPE_PRICE_PROFESSIONAL_YEARLY", installments: "STRIPE_PRICE_PROFESSIONAL_MONTHLY" },
  business: { upfront: "STRIPE_PRICE_BUSINESS_YEARLY", installments: "STRIPE_PRICE_BUSINESS_MONTHLY" },
};

const SOLO_PRICE_ENV: Record<SoloTier, string> = {
  solo_starter: "STRIPE_PRICE_SOLO_STARTER",
  solo_growth: "STRIPE_PRICE_SOLO_GROWTH",
  solo_pro: "STRIPE_PRICE_SOLO_PRO",
};

/**
 * Pay-as-you-go top-up packs. One Stripe price each, bought one-off.
 *
 * The pack's CONTENTS (which balance, how many) live in
 * packages/shared/src/credits.ts; only the price id lives here. `credit_type`
 * and `amount` are repeated because an Edge Function cannot import from the
 * workspace package — they must be kept in step with TOPUP_PACKS.
 */
export const TOPUP_PACKS: Record<string, { env: string; creditType: string; amount: number }> = {
  search_25: { env: "STRIPE_PRICE_TOPUP_SEARCH_25", creditType: "cv_search", amount: 25 },
  unlock_25: { env: "STRIPE_PRICE_TOPUP_UNLOCK_25", creditType: "cv_summary", amount: 25 },
  download_25: { env: "STRIPE_PRICE_TOPUP_DOWNLOAD_25", creditType: "cv_view", amount: 25 },
};

export function isSoloTier(v: unknown): v is SoloTier {
  return typeof v === "string" && (SOLO_TIERS as readonly string[]).includes(v);
}

export function isPackageTier(v: unknown): v is PackageTier {
  return typeof v === "string" && (PACKAGE_TIERS as readonly string[]).includes(v);
}

export function isSellableTier(v: unknown): v is SellableTier {
  return isPackageTier(v) || isSoloTier(v);
}

export function packagePriceIdFor(tier: PackageTier, mode: BillingMode): string {
  const key = PACKAGE_PRICE_ENV[tier][mode];
  const value = Deno.env.get(key);
  if (!value) throw new Error(`missing Stripe price secret: ${key}`);
  return value;
}

/**
 * Why this subscription may not move to `target`, or null when it may.
 *
 * Up is always fine. Down is fine on monthly billing only: a year was paid for
 * in one go, so a smaller package waits for the renewal.
 */
export function moveRefusal(current: string, target: SellableTier, mode: BillingMode | null): string | null {
  if (current === target) return `You are already on ${tierLabel(target)}.`;
  if (isTier(current)) return "This plan is no longer sold. Contact us to move to a new package.";
  if (isSoloTier(current) !== isSoloTier(target)) {
    return "You cannot move between company and individual plans. Cancel and start the other one.";
  }
  if (isPackageTier(target) && isPackageTier(current) && mode === "upfront"
      && PACKAGE_TIERS.indexOf(target) < PACKAGE_TIERS.indexOf(current)) {
    return "You paid for the whole year, so you can move to a smaller package when it renews.";
  }
  return null;
}

export function soloPriceIdFor(tier: SoloTier): string {
  const value = Deno.env.get(SOLO_PRICE_ENV[tier]);
  if (!value) throw new Error(`missing Stripe price secret: ${SOLO_PRICE_ENV[tier]}`);
  return value;
}

/** The price for a tier on sale. Solo ignores the billing mode. */
export function priceIdForAny(tier: SellableTier, mode: BillingMode): string {
  return isSoloTier(tier) ? soloPriceIdFor(tier) : packagePriceIdFor(tier, mode);
}

/**
 * The 14-day free trial, once per company. The subscription id stays on file
 * after a subscription ends, so cancelling and coming back is not a new trial.
 */
export function trialFor(
  existing: { stripe_subscription_id?: string | null } | null | undefined,
): { trial_period_days?: number } {
  return existing?.stripe_subscription_id ? {} : { trial_period_days: 14 };
}

/**
 * How Stripe charges a move between packages.
 *
 * Up is charged now, and refused as a whole when the card fails. Leaving it for
 * the next invoice would give a yearly customer the bigger package unpaid for up
 * to a year. Down is a credit on the next invoice.
 */
export function chargeFor(current: string, target: SellableTier): {
  proration_behavior: "always_invoice" | "create_prorations";
  payment_behavior?: "error_if_incomplete";
} {
  const order: readonly string[] = isSoloTier(target) ? SOLO_TIERS : PACKAGE_TIERS;
  return order.indexOf(target) > order.indexOf(current)
    ? { proration_behavior: "always_invoice", payment_behavior: "error_if_incomplete" }
    : { proration_behavior: "create_prorations" };
}

/** The top-up pack a one-off price id belongs to, or null. */
export function resolveTopupPrice(
  priceId: string | null | undefined,
): { packId: string; creditType: string; amount: number } | null {
  if (!priceId) return null;
  for (const [packId, pack] of Object.entries(TOPUP_PACKS)) {
    if (Deno.env.get(pack.env) === priceId) {
      return { packId, creditType: pack.creditType, amount: pack.amount };
    }
  }
  return null;
}

export function topupPriceIdFor(packId: string): string {
  const pack = TOPUP_PACKS[packId];
  if (!pack) throw new Error(`unknown top-up pack: ${packId}`);
  const value = Deno.env.get(pack.env);
  if (!value) throw new Error(`missing Stripe price secret: ${pack.env}`);
  return value;
}

export function isTier(v: unknown): v is Tier {
  return typeof v === "string" && (TIERS as readonly string[]).includes(v);
}

export function isBillingMode(v: unknown): v is BillingMode {
  return typeof v === "string" && (BILLING_MODES as readonly string[]).includes(v);
}

/**
 * Reverse lookup. null when the price is not one of ours (e.g. a legacy Pro
 * price, or one created by hand in the dashboard).
 *
 * A solo price, and a package paid monthly, resolve with `mode: null` — there is no 12-month term to pay
 * upfront or in installments, and computeTerm() treats a null mode as "no term
 * to compute", which is exactly right for a monthly subscription.
 */
export function resolvePrice(
  priceId: string | null | undefined,
): { tier: AnyTier; mode: BillingMode | null } | null {
  if (!priceId) return null;
  for (const tier of TIERS) {
    for (const mode of BILLING_MODES) {
      if (Deno.env.get(PRICE_ENV[tier][mode]) === priceId) return { tier, mode };
    }
  }
  for (const tier of PACKAGE_TIERS) {
    if (Deno.env.get(PACKAGE_PRICE_ENV[tier].upfront) === priceId) return { tier, mode: "upfront" };
    if (Deno.env.get(PACKAGE_PRICE_ENV[tier].installments) === priceId) return { tier, mode: null };
  }
  for (const tier of SOLO_TIERS) {
    if (Deno.env.get(SOLO_PRICE_ENV[tier]) === priceId) return { tier, mode: null };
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
export function computeTerm(sub: any, mode: BillingMode | null, family: "company" | "package" | "solo" = "company"): Term {
  const cpEnd = unixToDate(periodEnd(sub));
  const currentPeriodEnd = cpEnd ? cpEnd.toISOString() : null;

  // A monthly solo or package subscription has no commitment window. Reporting the billing
  // month as a "term" would put a one-month end date on the dashboard next to
  // copy about a 12-month term, and would make every yearly quota window one
  // month long.
  if (family === "solo" || (family === "package" && mode !== "upfront")) {
    return { termStart: null, termEnd: null, currentPeriodEnd };
  }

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

/**
 * Where Stripe returns the customer to.
 *
 * Stripe validates `success_url`, `cancel_url` and the portal's `return_url` as
 * http(s) URLs and rejects an app scheme outright, so pointing them straight at
 * `talentsouq://billing` failed at session creation — checkout never opened.
 * The web app hosts a return page that bounces to the app instead.
 *
 * `kind` tells the page a subscription started, so it isn't counted for a top-up.
 *
 * `PUBLIC_WEB_URL` overrides the default for preview deployments.
 */
export function billingReturnUrl(status?: "success" | "cancel", kind?: "subscription"): string {
  const base = (Deno.env.get("PUBLIC_WEB_URL") ?? "https://talentsouq.it.com").replace(/\/+$/, "");
  return `${base}/billing/return${status ? `?status=${status}` : ""}${status && kind ? `&kind=${kind}` : ""}`;
}

export function tierLabel(tier: AnyTier): string {
  switch (tier) {
    case "starter": return "Starter";
    case "professional": return "Professional";
    case "business": return "Business";
    case "premium": return "Premium";
    case "basic": return "Basic";
    case "solo_starter": return "Starter";
    case "solo_growth": return "Growth";
    case "solo_pro": return "Pro";
  }
}
