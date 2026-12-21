// Signs a Stripe webhook payload exactly as Stripe does, so tests can deliver a
// "payment succeeded" (or any) event to the local stripe-webhook function and
// exercise the real signature check, with no Stripe account involved.
import { createHmac } from "node:crypto";

/** Returns the Stripe-Signature header value for `payload` (the exact raw body string). */
export function stripeSignature(payload, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

/** A minimal Stripe event envelope around `object`. */
export function stripeEvent(type, object, id = `evt_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`) {
  return { id, object: "event", api_version: "2024-06-20", created: Math.floor(Date.now() / 1000), type, livemode: false, data: { object } };
}
