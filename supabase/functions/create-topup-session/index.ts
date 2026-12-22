import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { billingReturnUrl, TOPUP_PACKS, topupPriceIdFor } from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

/**
 * Buy a pay-as-you-go credit pack.
 *
 * "a pay-as-you-go top-up option lets a recruiter buy extra searches/unlocks
 * without upgrading tiers — useful for a one-off busy month."
 *
 * A one-off payment, not a subscription change: the tier and its renewal date
 * are untouched, and the credits land on `employer_credits.purchased`, which no
 * window roll resets. The grant itself happens in the webhook, keyed on the
 * checkout session id so a redelivery cannot double it — never here, because a
 * client that opened checkout and walked away must not be credited.
 */
Deno.serve(withOps("create-topup-session", async (req) => {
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
    const limited = await rateLimit("create-topup-session", user.id, LIMITS.checkout, admin);
    if (limited) return limited;

    const billing = await billingOrgFor(admin, user.id);
    if (!billing.ok) return billing.response;

    const body = await req.json().catch(() => ({}));
    const packId = body?.pack;
    if (typeof packId !== "string" || !TOPUP_PACKS[packId]) {
      return jsonResponse({ error: "That top-up pack is not available." }, 400);
    }
    const quantity = Number.isInteger(body?.quantity) ? Math.min(Math.max(body.quantity, 1), 20) : 1;

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_customer_id, status")
      .eq("employer_id", billing.orgId)
      .maybeSingle();

    // Top-ups extend an allowance, so there has to be one. Without a live
    // subscription the credits would sit on a balance the account cannot spend
    // from, which is a refund request waiting to happen.
    if (sub?.status !== "active" && sub?.status !== "trialing") {
      return jsonResponse({ error: "You need an active subscription before buying a top-up." }, 409);
    }
    if (!sub?.stripe_customer_id) return jsonResponse({ error: "This account has no billing profile yet." }, 400);

    // Only now: a missing price secret is a setup problem, and shouldn't hide
    // the "you need a subscription first" answer behind a 500.
    const price = topupPriceIdFor(packId);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: sub.stripe_customer_id,
      client_reference_id: billing.orgId,
      line_items: [{ price, quantity }],
      metadata: { employer_id: billing.orgId, pack: packId },
      success_url: billingReturnUrl("success"),
      cancel_url: billingReturnUrl("cancel"),
    });

    return jsonResponse({ url: session.url }, 200);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
}));
