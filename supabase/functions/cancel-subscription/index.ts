import { jsonResponse, preflight } from "../_shared/http.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

/**
 * Stop the renewal. Never ends a subscription immediately.
 *
 * A package paid monthly ends with the month, one paid yearly with the year.
 * The retired Basic and Premium bundles were a fixed 12-month commitment: it sets `cancel_at_period_end` (upfront, where the
 * billing period IS the term) or `cancel_at` the term end (installments, where
 * the billing period is one month and stopping at the next monthly boundary
 * would let someone walk away in month two).
 *
 * ⚠ This endpoint is the only cancellation path that understands the term. The
 * Stripe Billing Portal does not: unless its configuration has cancellation
 * disabled, a customer can open the portal and cancel at the next monthly
 * invoice regardless of what they committed to. Configure the portal to
 * disable cancellation and point the app's cancel action here — see
 * docs/specs/subscription-bundles.md.
 */
Deno.serve(withOps("cancel-subscription", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return jsonResponse({ error: "You need to sign in again." }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await admin.auth.getUser(token);
    const user = userData.user;
    if (!user) return jsonResponse({ error: "You need to sign in again." }, 401);

    const billing = await billingOrgFor(admin, user.id);
    if (!billing.ok) return billing.response;

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_subscription_id, status, billing_mode, term_end, current_period_end")
      .eq("employer_id", billing.orgId)
      .maybeSingle();

    if (!sub?.stripe_subscription_id) return jsonResponse({ error: "There is no subscription on this account." }, 400);
    if (sub.status !== "active" && sub.status !== "trialing") {
      return jsonResponse({ error: "This subscription is not active." }, 409);
    }

    const termEnd = sub.term_end ? new Date(sub.term_end) : null;

    if (sub.billing_mode === "installments" && termEnd && termEnd.getTime() > Date.now()) {
      // Monthly billing, annual commitment: stop at the term boundary, not the
      // next invoice. Stripe keeps charging monthly until then, which is the
      // commitment being honoured rather than an oversight.
      const updated = await stripe.subscriptions.update(sub.stripe_subscription_id, {
        cancel_at: Math.floor(termEnd.getTime() / 1000),
      });
      return jsonResponse({ ok: true, ends_at: termEnd.toISOString(), status: updated.status }, 200);
    }

    const updated = await stripe.subscriptions.update(sub.stripe_subscription_id, {
      cancel_at_period_end: true,
    });
    return jsonResponse({
        ok: true,
        ends_at: sub.term_end ?? sub.current_period_end ?? null,
        status: updated.status,
      }, 200);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
}));
