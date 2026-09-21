import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { billingReturnUrl, TOPUP_PACKS, topupPriceIdFor } from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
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

    const billing = await billingOrgFor(admin, user.id);
    if (!billing.ok) return billing.response;

    const body = await req.json().catch(() => ({}));
    const packId = body?.pack;
    if (typeof packId !== "string" || !TOPUP_PACKS[packId]) {
      return new Response("unknown top-up pack", { status: 400 });
    }
    const quantity = Number.isInteger(body?.quantity) ? Math.min(Math.max(body.quantity, 1), 20) : 1;
    const price = topupPriceIdFor(packId);

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_customer_id, status")
      .eq("employer_id", billing.orgId)
      .maybeSingle();

    // Top-ups extend an allowance, so there has to be one. Without a live
    // subscription the credits would sit on a balance the account cannot spend
    // from, which is a refund request waiting to happen.
    if (sub?.status !== "active" && sub?.status !== "trialing") {
      return new Response("a live subscription is required to buy a top-up", { status: 409 });
    }
    if (!sub?.stripe_customer_id) return new Response("no customer", { status: 400 });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: sub.stripe_customer_id,
      client_reference_id: billing.orgId,
      line_items: [{ price, quantity }],
      metadata: { employer_id: billing.orgId, pack: packId },
      success_url: billingReturnUrl("success"),
      cancel_url: billingReturnUrl("cancel"),
    });

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
