// Run: node --test supabase/functions/_shared/billing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { billingReturnUrl, chargeFor, computeTerm, isSellableTier, moveRefusal, priceIdForAny, resolvePrice, trialFor } from "./billing.ts";

(globalThis as Record<string, unknown>).Deno = { env: { get: (k: string) => (k.startsWith("STRIPE_PRICE_") ? k : undefined) } };

test("only a subscription checkout returns with the subscription mark", () => {
  const page = "https://talentsouq.it.com/billing/return";
  assert.equal(billingReturnUrl("success", "subscription"), `${page}?status=success&kind=subscription`);
  assert.equal(billingReturnUrl("success"), `${page}?status=success`);
  assert.equal(billingReturnUrl(), page);
});

test("Basic and Premium are retired, but a subscription on one still resolves", () => {
  assert.equal(isSellableTier("basic"), false);
  assert.equal(isSellableTier("premium"), false);
  assert.equal(isSellableTier("starter"), true);
  assert.deepEqual(resolvePrice("STRIPE_PRICE_PREMIUM_UPFRONT"), { tier: "premium", mode: "upfront" });
});

test("a package resolves back from its own price, monthly without a mode", () => {
  assert.equal(priceIdForAny("professional", "installments"), "STRIPE_PRICE_PROFESSIONAL_MONTHLY");
  assert.deepEqual(resolvePrice("STRIPE_PRICE_PROFESSIONAL_MONTHLY"), { tier: "professional", mode: null });
  assert.deepEqual(resolvePrice("STRIPE_PRICE_BUSINESS_YEARLY"), { tier: "business", mode: "upfront" });
});

test("a monthly package has no 12-month term, a yearly one does", () => {
  const start = Date.UTC(2026, 11, 1) / 1000;
  const monthly = { start_date: start, current_period_start: start, current_period_end: Date.UTC(2027, 0, 1) / 1000 };
  assert.deepEqual(computeTerm(monthly, null, "package"), {
    termStart: null, termEnd: null, currentPeriodEnd: "2027-01-01T00:00:00.000Z",
  });
  const yearly = { ...monthly, current_period_end: Date.UTC(2027, 11, 1) / 1000 };
  assert.equal(computeTerm(yearly, "upfront", "package").termEnd, "2027-12-01T00:00:00.000Z");
});

test("moving down is refused on a paid year, and across product families", () => {
  assert.equal(moveRefusal("starter", "business", "upfront"), null);
  assert.equal(moveRefusal("business", "starter", null), null);
  assert.match(moveRefusal("business", "starter", "upfront")!, /renews/);
  assert.match(moveRefusal("starter", "solo_pro", null)!, /individual/);
  assert.match(moveRefusal("premium", "business", "upfront")!, /no longer sold/);
  assert.match(moveRefusal("starter", "starter", null)!, /already/);
});

test("the free trial is given once per company", () => {
  assert.deepEqual(trialFor(null), { trial_period_days: 14 });
  assert.deepEqual(trialFor({ stripe_subscription_id: null }), { trial_period_days: 14 });
  assert.deepEqual(trialFor({ stripe_subscription_id: "sub_ended" }), {});
});

test("moving up is charged at once, moving down is a credit on the next invoice", () => {
  const now = { proration_behavior: "always_invoice", payment_behavior: "error_if_incomplete" };
  assert.deepEqual(chargeFor("starter", "business"), now);
  assert.deepEqual(chargeFor("solo_starter", "solo_pro"), now);
  assert.deepEqual(chargeFor("business", "starter"), { proration_behavior: "create_prorations" });
});
