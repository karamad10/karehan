import { jsonResponse, preflight } from "../_shared/http.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import { billingReturnUrl } from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

Deno.serve(withOps("create-portal-session", async (req) => {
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
      .select("stripe_customer_id")
      .eq("employer_id", billing.orgId)
      .maybeSingle();
    if (!sub?.stripe_customer_id) return jsonResponse({ error: "This account has no billing profile yet." }, 400);

    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripe_customer_id,
      return_url: billingReturnUrl(),
    });

    return jsonResponse({ url: session.url }, 200);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
}));
