import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";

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

    const { data: existing } = await admin.from("subscriptions").select("status").eq("employer_id", user.id).maybeSingle();
    if (existing?.status === "trialing" || existing?.status === "active") {
      return new Response("already subscribed", { status: 409 });
    }

    const { cycle } = await req.json().catch(() => ({ cycle: "monthly" }));
    const price = cycle === "yearly"
      ? Deno.env.get("STRIPE_PRICE_PRO_YEARLY")!
      : Deno.env.get("STRIPE_PRICE_PRO_MONTHLY")!;

    const { data: sub } = await admin.from("subscriptions").select("stripe_customer_id").eq("employer_id", user.id).maybeSingle();
    let customerId = sub?.stripe_customer_id ?? null;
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
      subscription_data: { trial_period_days: 14, metadata: { employer_id: user.id } },
      allow_promotion_codes: true,
      success_url: "talentsouq://billing?status=success",
      cancel_url: "talentsouq://billing?status=cancel",
    });

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
