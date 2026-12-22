// Resend webhook (spec §6): `email.opened` stamps job_match_email_sends.opened_at.
// Resend signs with Svix: HMAC-SHA256 over "{svix-id}.{svix-timestamp}.{body}"
// keyed by the base64 part of RESEND_WEBHOOK_SECRET ("whsec_…"). Fails closed
// when the secret is unset. verify_jwt = false in config.toml.
import { adminClient } from "../_shared/supabase.ts";
import { logOpsEvent, withOps } from "../_shared/ops.ts";

const TOLERANCE_S = 5 * 60;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifySvix(secret: string, headers: Headers, body: string, nowS = Math.floor(Date.now() / 1000)) {
  const id = headers.get("svix-id");
  const ts = headers.get("svix-timestamp");
  const sigs = headers.get("svix-signature");
  if (!id || !ts || !sigs) return false;
  if (!/^\d+$/.test(ts) || Math.abs(nowS - Number(ts)) > TOLERANCE_S) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    b64ToBytes(secret.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = bytesToB64(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  return sigs.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    return version === "v1" && !!sig && safeEqual(sig, expected);
  });
}

Deno.serve(withOps("resend-webhook", async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const secret = Deno.env.get("RESEND_WEBHOOK_SECRET");
  if (!secret) return new Response("not configured", { status: 500 });

  const body = await req.text();
  if (!(await verifySvix(secret, req.headers, body))) return new Response("bad signature", { status: 401 });

  let event: { type?: string; created_at?: string; data?: { email_id?: string } };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("bad json", { status: 400 });
  }

  if (event.type === "email.opened" && event.data?.email_id) {
    const { error } = await adminClient()
      .from("job_match_email_sends")
      .update({ opened_at: event.created_at ?? new Date().toISOString() })
      .eq("resend_id", event.data.email_id)
      .is("opened_at", null);
    if (error) {
      console.error("resend-webhook", error);
      return new Response("db error", { status: 500 });
    }
  }
  // Bounces and complaints feed the monitor (ops-health counts them). Only the
  // email id is kept, never the address.
  if (event.type === "email.bounced" || event.type === "email.complained") {
    await logOpsEvent("resend", event.type, { email_id: event.data?.email_id ?? null }, "warn");
  }
  // Every other event (and opens of transactional mail) is acknowledged and ignored.
  return new Response("ok", { status: 200 });
}));
