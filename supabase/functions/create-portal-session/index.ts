import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { billingReturnUrl } from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";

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

    const billing = await billingOrgFor(admin, user.id);
    if (!billing.ok) return billing.response;

    const { data: sub } = await admin
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("employer_id", billing.orgId)
      .maybeSingle();
    if (!sub?.stripe_customer_id) return new Response("no customer", { status: 400 });

    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripe_customer_id,
      return_url: billingReturnUrl(),
    });

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
