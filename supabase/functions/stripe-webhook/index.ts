import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@17?target=deno";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();

const PRICE_YEARLY = Deno.env.get("STRIPE_PRICE_PRO_YEARLY");

function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

async function notify(db: ReturnType<typeof admin>, employerId: string, type: string, title: string, body: string) {
  await db.from("notifications").insert({ user_id: employerId, type, title, body, data: {} });
}

async function syncSubscription(db: ReturnType<typeof admin>, sub: any, employerIdHint?: string) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  const employerId = employerIdHint ?? sub.metadata?.employer_id ?? null;

  const priceId = sub.items?.data?.[0]?.price?.id ?? null;
  const cycle = priceId && PRICE_YEARLY && priceId === PRICE_YEARLY ? "yearly" : "monthly";
  const status: string = sub.status;
  const plan = status === "trialing" || status === "active" ? "pro" : "free";

  const patch: Record<string, unknown> = {
    stripe_subscription_id: sub.id,
    plan,
    status,
    billing_cycle: cycle,
    current_period_end: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    trial_ends_at: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };

  let targetEmployer = employerId;
  if (!targetEmployer && customerId) {
    const { data } = await db.from("subscriptions").select("employer_id").eq("stripe_customer_id", customerId).maybeSingle();
    targetEmployer = data?.employer_id ?? null;
  }
  if (!targetEmployer) return;

  await db.from("subscriptions").upsert({
    employer_id: targetEmployer,
    stripe_customer_id: customerId,
    ...patch,
  });
  return { employerId: targetEmployer, status, plan, cancelAtPeriodEnd: patch.cancel_at_period_end };
}

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET")!;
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
        if (session.subscription) {
          const sub = await stripe.subscriptions.retrieve(session.subscription as string);
          const res = await syncSubscription(db, sub, employerId);
          if (res?.employerId) {
            await notify(db, res.employerId, "subscription_activated", "You're on Pro", "Your Pro subscription is active. Enjoy unlimited postings and featured listings.");
          }
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub = event.data.object;
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
        let wasCanceling = false;
        if (customerId) {
          const { data: existing } = await db.from("subscriptions").select("cancel_at_period_end").eq("stripe_customer_id", customerId).maybeSingle();
          wasCanceling = existing?.cancel_at_period_end ?? false;
        }
        const res = await syncSubscription(db, sub);
        if (res?.employerId && res.cancelAtPeriodEnd && !wasCanceling) {
          await notify(db, res.employerId, "subscription_canceled", "Subscription ending", "Your Pro plan will not renew. You'll move to Free at the end of the period.");
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const res = await syncSubscription(db, sub);
        if (res?.employerId) {
          await notify(db, res.employerId, "subscription_canceled", "Subscription ended", "Your Pro plan has ended. You're now on the Free plan.");
        }
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object;
        const customerId = invoice.customer as string;
        const { data } = await db.from("subscriptions").select("employer_id").eq("stripe_customer_id", customerId).maybeSingle();
        if (data?.employer_id) {
          await notify(db, data.employer_id, "payment_failed", "Payment failed", "We couldn't process your payment. Update your card to keep Pro.");
        }
        break;
      }
      case "invoice.paid":
        break;
    }
    return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
