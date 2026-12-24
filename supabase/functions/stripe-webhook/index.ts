import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";
import {
  computeTerm, isPackageTier, isSoloTier, resolvePrice, resolveTopupPrice, tierLabel,
  type AnyTier, type BillingMode,
} from "../_shared/billing.ts";
import { stripeHostOptions } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
  ...stripeHostOptions(),
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const LIVE_STATUSES = ["trialing", "active"];

function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

async function notify(
  db: ReturnType<typeof admin>,
  employerId: string,
  type: string,
  title: string,
  body: string,
) {
  await db.from("notifications").insert({ user_id: employerId, type, title, body, data: {} });
}

type SyncResult = {
  employerId: string;
  status: string;
  plan: string;
  tier: AnyTier | null;
  mode: BillingMode | null;
  cancelAtPeriodEnd: boolean;
};

/**
 * Mirror a Stripe subscription onto public.subscriptions.
 *
 * The tier comes from the PRICE, not the status. With one paid price the two
 * were the same statement; with Basic and Premium the status only says the
 * subscription is live. A price we do not recognise (a legacy Pro price, or one
 * created by hand in the dashboard) leaves the stored plan alone rather than
 * guessing, so a mis-click in Stripe cannot silently downgrade an account.
 */
async function syncSubscription(
  db: ReturnType<typeof admin>,
  sub: any,
  employerIdHint?: string,
): Promise<SyncResult | undefined> {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;

  let targetEmployer: string | null = employerIdHint ?? sub.metadata?.employer_id ?? null;
  if (!targetEmployer && customerId) {
    const { data } = await db
      .from("subscriptions")
      .select("employer_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
    targetEmployer = data?.employer_id ?? null;
  }
  if (!targetEmployer) return;

  const status: string = sub.status;
  const live = LIVE_STATUSES.includes(status);
  const priceId = sub.items?.data?.[0]?.price?.id ?? null;
  const resolved = resolvePrice(priceId);

  const { data: current } = await db
    .from("subscriptions")
    .select("plan, billing_mode, term_start")
    .eq("employer_id", targetEmployer)
    .maybeSingle();

  // A recognised price decides the mode, including "none" for monthly. Falling
  // back to the stored one would keep a yearly term on a customer who now pays monthly.
  const mode: BillingMode | null = resolved ? resolved.mode : (current?.billing_mode as BillingMode) ?? null;
  // A solo subscription is monthly and has no 12-month term. Deciding that from
  // the tier rather than from the absence of a mode keeps a legacy row with a
  // stale billing_mode from inventing a term for it.
  const solo = resolved ? isSoloTier(resolved.tier) : isSoloTier(current?.plan);
  const isPackage = resolved ? isPackageTier(resolved.tier) : isPackageTier(current?.plan);
  const monthlyNoTerm = solo || (isPackage && mode !== "upfront");
  const term = computeTerm(sub, mode, solo ? "solo" : isPackage ? "package" : "company");

  // Not live => free, whatever was bought. Live => the resolved tier, or the
  // tier already on file when the price is unrecognised.
  const plan = live ? (resolved?.tier ?? current?.plan ?? "free") : "free";

  const patch: Record<string, unknown> = {
    employer_id: targetEmployer,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    plan,
    status,
    billing_mode: monthlyNoTerm ? null : mode,
    // Kept for continuity with the pre-bundle column; the term fields below are
    // what the dashboard and the annual quota windows actually read.
    billing_cycle: monthlyNoTerm ? "monthly" : mode === "upfront" ? "yearly" : mode === "installments" ? "monthly" : null,
    current_period_end: term.currentPeriodEnd,
    term_start: live ? term.termStart : null,
    term_end: live ? term.termEnd : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };

  await db.from("subscriptions").upsert(patch);

  // Re-point allowances at the new tier immediately. Without this an upgrade
  // would not raise the ceilings until the employer next opened the app and
  // triggered sync_employer_credits() themselves.
  await db.rpc("sync_employer_credits_for", { p_employer: targetEmployer });

  return {
    employerId: targetEmployer,
    status,
    plan,
    tier: resolved?.tier ?? null,
    mode,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
  };
}

Deno.serve(withOps("stripe-webhook", async (req) => {
  const sig = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  // 5xx, so it is logged and Stripe sends the event again later.
  if (!secret) return new Response("not configured", { status: 500 });
  const raw = await req.text();
  let event: any;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig!, secret, undefined, cryptoProvider);
  } catch (e) {
    return new Response(`bad signature: ${e}`, { status: 400 });
  }

  const db = admin();
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const employerId = session.client_reference_id ?? session.metadata?.employer_id ?? null;

        // A pay-as-you-go top-up: one-off payment, no subscription. The grant is
        // keyed on the session id, so a redelivered webhook — Stripe guarantees
        // at-least-once, not exactly-once — adds the credits only the once.
        if (session.mode === "payment" && employerId) {
          const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
          const pack = resolveTopupPrice(lineItems.data?.[0]?.price?.id ?? null);
          const quantity = lineItems.data?.[0]?.quantity ?? 1;
          if (pack) {
            const { data: granted } = await db.rpc("grant_credits", {
              p_employer: employerId,
              p_credit_type: pack.creditType,
              p_amount: pack.amount * quantity,
              p_reference: session.id,
            });
            if (granted) {
              await notify(
                db,
                employerId,
                "subscription_activated",
                "Top-up added",
                `${pack.amount * quantity} extra credits are on your account. They do not expire at the end of the month.`,
              );
            }
          } else {
            console.warn("top-up session with an unrecognised price", session.id);
          }
          break;
        }

        if (session.subscription) {
          const sub = await stripe.subscriptions.retrieve(session.subscription as string);
          const res = await syncSubscription(db, sub, employerId);
          if (res?.employerId) {
            const label = res.tier ? tierLabel(res.tier) : "your plan";
            const anyMonth = isSoloTier(res.plan) || (isPackageTier(res.plan) && res.mode !== "upfront");
            await notify(
              db,
              res.employerId,
              "subscription_activated",
              `You're on ${label}`,
              anyMonth
                ? `Your ${label} plan is active, billed monthly. Cancel any time before the next renewal.`
                : res.mode === "installments"
                  ? `Your ${label} subscription is active, billed monthly across a 12-month term.`
                  : `Your ${label} subscription is active for the next 12 months.`,
            );
          }
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        let wasCanceling = false;
        let previousPlan: string | null = null;
        if (customerId) {
          const { data: existing } = await db
            .from("subscriptions")
            .select("cancel_at_period_end, plan")
            .eq("stripe_customer_id", customerId)
            .maybeSingle();
          wasCanceling = existing?.cancel_at_period_end ?? false;
          previousPlan = existing?.plan ?? null;
        }
        const res = await syncSubscription(db, sub);
        if (!res?.employerId) break;

        if (res.cancelAtPeriodEnd && !wasCanceling) {
          await notify(
            db,
            res.employerId,
            "subscription_canceled",
            "Subscription ending",
            "Your plan will not renew. You'll move to Free when the period you paid for ends.",
          );
        } else if (previousPlan && previousPlan !== res.plan && res.plan !== "free") {
          const label = res.tier ? tierLabel(res.tier) : res.plan;
          await notify(
            db,
            res.employerId,
            "subscription_activated",
            `You're on ${label}`,
            `Your plan changed to ${label}. Your allowances have been updated.`,
          );
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const res = await syncSubscription(db, sub);
        if (res?.employerId) {
          await notify(
            db,
            res.employerId,
            "subscription_canceled",
            "Subscription ended",
            "Your plan has ended. You're now on the Free plan.",
          );
        }
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const customerId = invoice.customer as string;
        const { data } = await db
          .from("subscriptions")
          .select("employer_id")
          .eq("stripe_customer_id", customerId)
          .maybeSingle();
        if (data?.employer_id) {
          await notify(
            db,
            data.employer_id,
            "payment_failed",
            "Payment failed",
            "We couldn't process your payment. Update your card to keep your plan active.",
          );
        }
        break;
      }
      case "invoice.paid":
        break;
    }
    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
}));
