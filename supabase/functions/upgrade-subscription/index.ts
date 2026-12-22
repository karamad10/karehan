import { jsonResponse, preflight } from "../_shared/http.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import {
  isAnyTier, isSoloTier, priceIdForAny, type AnyTier, type BillingMode,
} from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

/**
 * Change tier within a product family, prorated.
 *
 * COMPANY BUNDLES — Basic -> Premium only (bundle spec, section 3). The
 * 12-month term is NOT restarted: swapping the price inside the current Stripe
 * billing period leaves that period's boundaries alone, which keeps
 * `term_start` stable, and `sync_employer_credits_for` only resets `used` when
 * the window actually moves. So the employer keeps the term they bought, their
 * spent quota carries over, and the ceilings rise immediately. Downgrades are
 * deliberately refused: the term is a fixed commitment, so Premium -> Basic is
 * a renewal-time decision.
 *
 * SOLO TIERS — both directions, because the freelance spec asks for
 * "upgrade/downgrade with proration" and there is no commitment to protect.
 *
 * Crossing between families is not a tier change and is refused here: a solo
 * recruiter becoming a company converts the account first
 * (`convert_to_company_account`) and then buys a bundle.
 *
 * Stripe raises the difference as a proration. The resulting
 * subscription.updated webhook is what writes the new tier to our side.
 */
Deno.serve(withOps("upgrade-subscription", async (req) => {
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
      .select("stripe_subscription_id, plan, status, billing_mode")
      .eq("employer_id", billing.orgId)
      .maybeSingle();

    if (!sub?.stripe_subscription_id) return jsonResponse({ error: "There is no subscription on this account." }, 400);
    if (sub.status !== "active" && sub.status !== "trialing") {
      return jsonResponse({ error: "This subscription is not active." }, 409);
    }

    const body = await req.json().catch(() => ({}));
    // No tier given means the old Basic -> Premium call, which is all this
    // endpoint used to do.
    const target: AnyTier = isAnyTier(body?.tier) ? body.tier : "premium";
    const current = sub.plan as string;

    if (current === target) return jsonResponse({ error: `You are already on ${target}.` }, 409);
    if (isSoloTier(current) !== isSoloTier(target)) {
      return jsonResponse({ error: "You cannot move between company and individual plans. Cancel and start the other one." }, 409);
    }
    if (!isSoloTier(target)) {
      // Company bundles: up only, and only from basic.
      if (target !== "premium" || current !== "basic") {
        return jsonResponse({ error: "Only Basic can upgrade, and only to Premium." }, 409);
      }
    }

    const mode = (sub.billing_mode ?? "upfront") as BillingMode;
    const newPrice = priceIdForAny(target, mode);

    const stripeSub = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
    const itemId = stripeSub.items?.data?.[0]?.id;
    if (!itemId) return jsonResponse({ error: "This subscription has nothing to upgrade." }, 500);

    const updated = await stripe.subscriptions.update(sub.stripe_subscription_id, {
      items: [{ id: itemId, price: newPrice }],
      proration_behavior: "create_prorations",
      metadata: {
        ...(stripeSub.metadata ?? {}),
        employer_id: billing.orgId,
        tier: target,
        billing_mode: isSoloTier(target) ? "monthly" : mode,
      },
    });

    return jsonResponse({ ok: true, subscription_id: updated.id, status: updated.status }, 200);
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
}));
