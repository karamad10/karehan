import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { priceIdFor, type BillingMode } from "../_shared/billing.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
});

/**
 * Basic -> Premium, mid-term (bundle spec, section 3).
 *
 * The 12-month term is NOT restarted. Swapping the price inside the current
 * Stripe billing period leaves that period's boundaries alone, which is what
 * keeps `term_start` stable — and `sync_employer_credits_for` only resets `used`
 * when the window actually moves. So the employer keeps the term they bought,
 * their spent quota carries over, and the ceilings rise immediately.
 *
 * Stripe raises the difference as a proration: a credit for the unused part of
 * Basic against a charge for the rest of the term on Premium. The resulting
 * subscription.updated webhook is what writes the new tier to our side.
 *
 * Downgrades are deliberately absent. The term is a fixed 12-month commitment,
 * so Premium -> Basic is a renewal-time decision, not a mid-term one.
 */
Deno.serve(async (req) => {
  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return new Response("unauthorized", { status: 401 });

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: userData } = await admin.auth.getUser(token);
    const user = userData.user;
    if (!user) return new Response("unauthorized", { status: 401 });

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_subscription_id, plan, status, billing_mode")
      .eq("employer_id", user.id)
      .maybeSingle();

    if (!sub?.stripe_subscription_id) return new Response("no subscription", { status: 400 });
    if (sub.status !== "active" && sub.status !== "trialing") {
      return new Response("subscription is not active", { status: 409 });
    }
    if (sub.plan === "premium") return new Response("already on premium", { status: 409 });
    if (sub.plan !== "basic") return new Response("only basic can upgrade", { status: 409 });

    const mode = (sub.billing_mode ?? "upfront") as BillingMode;
    const newPrice = priceIdFor("premium", mode);

    const stripeSub = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
    const itemId = stripeSub.items?.data?.[0]?.id;
    if (!itemId) return new Response("subscription has no item to upgrade", { status: 500 });

    const updated = await stripe.subscriptions.update(sub.stripe_subscription_id, {
      items: [{ id: itemId, price: newPrice }],
      proration_behavior: "create_prorations",
      metadata: { ...(stripeSub.metadata ?? {}), tier: "premium", billing_mode: mode },
    });

    return new Response(
      JSON.stringify({ ok: true, subscription_id: updated.id, status: updated.status }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
