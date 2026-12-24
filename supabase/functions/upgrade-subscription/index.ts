import { jsonResponse, preflight } from "../_shared/http.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import {
  chargeFor, isPackageTier, isSellableTier, moveRefusal, priceIdForAny, tierLabel, type BillingMode, type PackageTier,
} from "../_shared/billing.ts";
import { billingOrgFor } from "../_shared/org.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});

async function doesNotFit(admin: SupabaseClient, orgId: string, target: PackageTier): Promise<string | null> {
  const [features, jobs, members] = await Promise.all([
    admin.from("plan_features").select("max_active_jobs, seats").eq("plan", target).single(),
    admin.from("jobs").select("id", { count: "exact", head: true }).eq("employer_id", orgId).eq("status", "active"),
    admin.from("organization_members").select("user_id", { count: "exact", head: true }).eq("organization_id", orgId),
  ]);
  const failed = features.error ?? jobs.error ?? members.error;
  if (failed) throw failed;
  const { max_active_jobs: maxJobs, seats } = features.data as { max_active_jobs: number | null; seats: number };
  if (maxJobs !== null && (jobs.count ?? 0) > maxJobs) {
    return `${tierLabel(target)} includes ${maxJobs} active vacancies and you have ${jobs.count}. Close some first.`;
  }
  if ((members.count ?? 0) > seats) {
    return `${tierLabel(target)} includes ${seats} team login(s) and you have ${members.count}. Remove some first.`;
  }
  return null;
}

/**
 * Change package within a product family, prorated by Stripe.
 *
 * Up is always possible. Down only on monthly billing, and only when the
 * company already fits the smaller package: the vacancy and seat limits are
 * checked when something is added, so without this a company could publish 25
 * vacancies on Business and keep them on Starter.
 *
 * Swapping the price inside the running billing period leaves its dates alone,
 * so usage so far carries over and the new limits apply at once. The
 * subscription.updated webhook writes the new plan to our side.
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
    const target = body?.tier;
    if (!isSellableTier(target)) return jsonResponse({ error: "That plan is not available." }, 400);
    const mode = (sub.billing_mode ?? null) as BillingMode | null;
    const refusal = moveRefusal(sub.plan as string, target, mode);
    if (refusal) return jsonResponse({ error: refusal }, 409);

    if (isPackageTier(target)) {
      const tooBig = await doesNotFit(admin, billing.orgId, target);
      if (tooBig) return jsonResponse({ error: tooBig }, 409);
    }

    // No stored mode means paid monthly. Defaulting to yearly here would turn a
    // monthly customer's upgrade into a charge for a whole year.
    const newPrice = priceIdForAny(target, mode ?? "installments");

    const stripeSub = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
    const itemId = stripeSub.items?.data?.[0]?.id;
    if (!itemId) return jsonResponse({ error: "This subscription has nothing to upgrade." }, 500);

    const updated = await stripe.subscriptions.update(sub.stripe_subscription_id, {
      items: [{ id: itemId, price: newPrice }],
      ...chargeFor(sub.plan as string, target),
      metadata: {
        ...(stripeSub.metadata ?? {}),
        employer_id: billing.orgId,
        tier: target,
        billing_mode: mode === "upfront" ? "yearly" : "monthly",
      },
    });

    return jsonResponse({ ok: true, subscription_id: updated.id, status: updated.status }, 200);
  } catch (e) {
    // The card was refused, or the bank wants the customer to confirm. Stripe left the subscription as it was.
    if ((e as { statusCode?: number })?.statusCode === 402) {
      return jsonResponse({ error: "Your card could not be charged, so nothing was changed. Update your payment method and try again." }, 402);
    }
    return jsonResponse({ error: String(e) }, 500);
  }
}));
