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

export type AnyTier = Tier | SoloTier;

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

export function isAnyTier(v: unknown): v is AnyTier {
  return isTier(v) || isSoloTier(v);
}

export function soloPriceIdFor(tier: SoloTier): string {
  const value = Deno.env.get(SOLO_PRICE_ENV[tier]);
  if (!value) throw new Error(`missing Stripe price secret: ${SOLO_PRICE_ENV[tier]}`);
  return value;
}

/** The price for a tier in either family. Solo ignores the billing mode. */
export function priceIdForAny(tier: AnyTier, mode: BillingMode): string {
  return isSoloTier(tier) ? soloPriceIdFor(tier) : priceIdFor(tier, mode);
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

/** Throws rather than returning undefined: a missing secret must fail loudly at checkout. */
export function priceIdFor(tier: Tier, mode: BillingMode): string {
  const key = PRICE_ENV[tier][mode];
  const value = Deno.env.get(key);
  if (!value) throw new Error(`missing Stripe price secret: ${key}`);
  return value;
}

/**
 * Reverse lookup. null when the price is not one of ours (e.g. a legacy Pro
 * price, or one created by hand in the dashboard).
 *
 * A solo price resolves with `mode: null` — there is no 12-month term to pay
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
export function computeTerm(sub: any, mode: BillingMode | null, family: "company" | "solo" = "company"): Term {
  const cpEnd = unixToDate(periodEnd(sub));
  const currentPeriodEnd = cpEnd ? cpEnd.toISOString() : null;

  // A monthly solo subscription has no commitment window. Reporting the billing
  // month as a "term" would put a one-month end date on the dashboard next to
  // copy about a 12-month term, and would make every yearly quota window one
  // month long.
  if (family === "solo") {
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
    case "premium": return "Premium";
    case "basic": return "Basic";
    case "solo_starter": return "Starter";
    case "solo_growth": return "Growth";
    case "solo_pro": return "Pro";
  }
}
