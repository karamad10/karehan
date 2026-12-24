#!/usr/bin/env node
/**
 * One-step Stripe setup for launch (TODO.md, step 5).
 *
 *   STRIPE_SECRET_KEY=sk_live_… node scripts/stripe-setup.mjs
 *
 * 1. Creates the TalentSouq products and prices the billing functions expect
 *    (supabase/functions/_shared/billing.ts). Safe to run again: every price
 *    has a `lookup_key`, and an existing price with the same key and amount is
 *    reused instead of duplicated. If an amount changed, a new price is created
 *    and the key is moved to it (`transfer_lookup_key`).
 * 2. Locks down the default customer portal: invoices and payment methods
 *    only. Plan changes and cancelling go through our own functions, which check
 *    the vacancy and seat limits (TODO: "turn off cancel-in-portal").
 * 3. Prints the `supabase secrets set` command with every price id.
 *
 * Keep PRICES in step with packages/shared/src/pricing.ts (what the app shows).
 * Amounts are in AED. A null amount is skipped with a warning; fill it in once
 * decided (the top-up packs have no price yet).
 */

const PRICES = [
  // Company packages: yearly is one payment, monthly can be cancelled any month.
  { env: "STRIPE_PRICE_STARTER_YEARLY", product: "TalentSouq Starter", amount: 1490, interval: "year" },
  { env: "STRIPE_PRICE_STARTER_MONTHLY", product: "TalentSouq Starter", amount: 149, interval: "month" },
  { env: "STRIPE_PRICE_PROFESSIONAL_YEARLY", product: "TalentSouq Professional", amount: 4990, interval: "year" },
  { env: "STRIPE_PRICE_PROFESSIONAL_MONTHLY", product: "TalentSouq Professional", amount: 499, interval: "month" },
  { env: "STRIPE_PRICE_BUSINESS_YEARLY", product: "TalentSouq Business", amount: 12990, interval: "year" },
  { env: "STRIPE_PRICE_BUSINESS_MONTHLY", product: "TalentSouq Business", amount: 1299, interval: "month" },
  // Freelance recruiter tiers (flag-gated off in the app until these exist).
  { env: "STRIPE_PRICE_SOLO_STARTER", product: "TalentSouq Solo Starter", amount: 299, interval: "month" },
  { env: "STRIPE_PRICE_SOLO_GROWTH", product: "TalentSouq Solo Growth", amount: 699, interval: "month" },
  { env: "STRIPE_PRICE_SOLO_PRO", product: "TalentSouq Solo Pro", amount: 1299, interval: "month" },
  // One-off top-up packs. Amounts not decided yet.
  { env: "STRIPE_PRICE_TOPUP_SEARCH_25", product: "25 CV searches", amount: null, interval: null },
  { env: "STRIPE_PRICE_TOPUP_UNLOCK_25", product: "25 CV summaries", amount: null, interval: null },
  { env: "STRIPE_PRICE_TOPUP_DOWNLOAD_25", product: "25 CV downloads", amount: null, interval: null },
];

const KEY = process.env.STRIPE_SECRET_KEY;
if (!KEY) {
  console.error("Set STRIPE_SECRET_KEY (sk_live_… for production, sk_test_… to rehearse).");
  process.exit(1);
}
const live = KEY.startsWith("sk_live_");
console.log(live ? "Stripe LIVE mode" : "Stripe TEST mode (prices made here do not exist in live mode)");

async function stripe(method, path, params) {
  const body = params ? new URLSearchParams(flatten(params)).toString() : undefined;
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : body,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

/** Stripe's form encoding: nested objects and arrays as a[b][0]=… */
function flatten(obj, prefix = "") {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => out.push(...flatten({ [i]: item }, key)));
    else if (typeof v === "object") out.push(...flatten(v, key));
    else out.push([key, String(v)]);
  }
  return out;
}

const products = new Map();
async function productId(name) {
  if (products.has(name)) return products.get(name);
  const found = await stripe("GET", "products/search", { query: `name:'${name}' AND active:'true'` });
  const id = found.data[0]?.id ?? (await stripe("POST", "products", { name })).id;
  products.set(name, id);
  return id;
}

const secrets = [];
for (const p of PRICES) {
  if (p.amount == null) {
    console.warn(`· skipped ${p.env}: no amount set`);
    continue;
  }
  const lookup = `talentsouq_${p.env.replace("STRIPE_PRICE_", "").toLowerCase()}`;
  const unit = Math.round(p.amount * 100);
  const existing = (await stripe("GET", "prices", { lookup_keys: [lookup], active: true })).data[0];
  let price = existing;
  if (!existing || existing.unit_amount !== unit || existing.currency !== "aed") {
    price = await stripe("POST", "prices", {
      product: await productId(p.product),
      currency: "aed",
      unit_amount: unit,
      lookup_key: lookup,
      transfer_lookup_key: true,
      ...(p.interval ? { recurring: { interval: p.interval } } : {}),
    });
    console.log(`+ ${p.env} = ${price.id} (AED ${p.amount}${p.interval ? `/${p.interval}` : ""})`);
  } else {
    console.log(`= ${p.env} = ${price.id} (unchanged)`);
  }
  secrets.push(`${p.env}=${price.id}`);
}

// The default portal: invoices and card only.
const configs = await stripe("GET", "billing_portal/configurations", { is_default: true });
const portal = {
  features: {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
    subscription_cancel: { enabled: false },
    subscription_update: { enabled: false },
  },
  business_profile: { privacy_policy_url: "https://talentsouq.it.com/privacy", terms_of_service_url: "https://talentsouq.it.com/terms" },
};
if (configs.data[0]) await stripe("POST", `billing_portal/configurations/${configs.data[0].id}`, portal);
else await stripe("POST", "billing_portal/configurations", portal);
console.log("✓ customer portal: invoices and payment method only");

console.log("\nNow run (from the karehan repo):\n");
console.log(`npx supabase@2 secrets set ${secrets.join(" ")}`);
console.log("\nThen set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET the same way if they are not set yet,");
console.log("and set `provisional: false` in packages/shared/src/pricing.ts once these are the final prices.");
