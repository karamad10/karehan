// Run: node --test supabase/functions/_shared/billing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { billingReturnUrl } from "./billing.ts";

(globalThis as Record<string, unknown>).Deno = { env: { get: () => undefined } };

test("only a subscription checkout returns with the subscription mark", () => {
  const page = "https://talentsouq.it.com/billing/return";
  assert.equal(billingReturnUrl("success", "subscription"), `${page}?status=success&kind=subscription`);
  assert.equal(billingReturnUrl("success"), `${page}?status=success`);
  assert.equal(billingReturnUrl(), page);
});
