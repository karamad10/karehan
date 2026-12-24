import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import {
  billingReturnUrl, isBillingMode, isSellableTier, isSoloTier, priceIdForAny, TERM_MONTHS, trialFor,
} from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

Deno.serve(withOps("create-checkout-session", async (req) => {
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
    const limited = await rateLimit("create-checkout-session", user.id, LIMITS.checkout, admin);
    if (limited) return limited;

    // The subscription belongs to the ORGANIZATION, not to whoever opened the
    // screen. For a founder these are the same id; for an invited admin they
    // are not, and keying the purchase on their own profile id would have
    // bought a plan nobody in the company could read.
    const billing = await billingOrgFor(admin, user.id);
    if (!billing.ok) return billing.response;
    const employerId = billing.orgId;

    const { data: existing } = await admin
      .from("subscriptions")
      .select("status, stripe_customer_id, stripe_subscription_id")
      .eq("employer_id", employerId)
      .maybeSingle();

    // An account that already holds a live subscription upgrades through
    // upgrade-subscription (which prorates against the running term), never by
    // buying a second one here.
    if (existing?.status === "trialing" || existing?.status === "active") {
      return jsonResponse({ error: "This account already has an active subscription." }, 409);
    }
    // A failed payment leaves the subscription running in Stripe. Buying again
    // would charge the company twice once the first card works.
    if (existing?.status === "past_due" || existing?.status === "unpaid" || existing?.status === "paused") {
      return jsonResponse({ error: "Your last payment didn't go through. Update your payment method instead of buying again." }, 409);
    }

    const body = await req.json().catch(() => ({}));
    const tier = body?.tier;
    const mode = body?.mode ?? "upfront";
    if (!isSellableTier(tier)) return jsonResponse({ error: "That plan is not available." }, 400);
    if (!isBillingMode(mode)) return jsonResponse({ error: "That billing option is not available." }, 400);

    const solo = isSoloTier(tier);

    // The tier has to match what kind of account this is. Otherwise an
    // individual recruiter could buy a 4-seat company bundle they cannot use,
    // or a company could buy a one-seat solo plan and lose job posting.
    const { data: employer } = await admin
      .from("employer_profiles")
      .select("account_kind")
      .eq("profile_id", employerId)
      .maybeSingle();
    const individual = employer?.account_kind === "individual";
    if (solo !== individual) {
      return jsonResponse(
        {
          error: solo
            ? "Solo plans are for individual recruiter accounts."
            : "Company packages are for company accounts.",
        },
        409,
      );
    }

    const price = priceIdForAny(tier, mode);

    let customerId = existing?.stripe_customer_id ?? null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ?? undefined,
        metadata: { employer_id: employerId },
      });
      customerId = customer.id;
      await admin.from("subscriptions").upsert({ employer_id: employerId, stripe_customer_id: customerId });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: employerId,
      line_items: [{ price, quantity: 1 }],
      subscription_data: {
        // The freelance spec asks for an introductory offer; a 14-day trial is
        // the same one the bundles already run.
        ...trialFor(existing),
        // The webhook reads the tier from the price, not from here. This
        // metadata exists so a subscription is legible in the Stripe dashboard
        // and so support can see what was sold without a price lookup.
        metadata: {
          employer_id: employerId,
          tier,
          billing_mode: solo || mode === "installments" ? "monthly" : "yearly",
          term_months: solo || mode === "installments" ? "" : String(TERM_MONTHS),
        },
      },
      allow_promotion_codes: true,
      success_url: billingReturnUrl("success", "subscription"),
      cancel_url: billingReturnUrl("cancel"),
    });

    return jsonResponse({ url: session.url }, 200);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
}));
