import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { isBillingMode, isTier, priceIdFor, TERM_MONTHS } from "../_shared/billing.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
});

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

    const { data: existing } = await admin
      .from("subscriptions")
      .select("status, stripe_customer_id")
      .eq("employer_id", user.id)
      .maybeSingle();

    // An account that already holds a live subscription upgrades through
    // upgrade-subscription (which prorates against the running term), never by
    // buying a second one here.
    if (existing?.status === "trialing" || existing?.status === "active") {
      return new Response("already subscribed", { status: 409 });
    }

    const body = await req.json().catch(() => ({}));
    const tier = body?.tier;
    const mode = body?.mode ?? "upfront";
    if (!isTier(tier)) return new Response("unknown tier", { status: 400 });
    if (!isBillingMode(mode)) return new Response("unknown billing mode", { status: 400 });

    const price = priceIdFor(tier, mode);

    let customerId = existing?.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { employer_id: user.id },
      });
      customerId = customer.id;
      await admin.from("subscriptions").upsert({ employer_id: user.id, stripe_customer_id: customerId });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price, quantity: 1 }],
      subscription_data: {
        trial_period_days: 14,
        // The webhook reads the tier from the price, not from here. This
        // metadata exists so a subscription is legible in the Stripe dashboard
        // and so support can see what was sold without a price lookup.
        metadata: {
          employer_id: user.id,
          tier,
          billing_mode: mode,
          term_months: String(TERM_MONTHS),
        },
      },
      allow_promotion_codes: true,
      success_url: "talentsouq://billing?status=success",
      cancel_url: "talentsouq://billing?status=cancel",
    });

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
