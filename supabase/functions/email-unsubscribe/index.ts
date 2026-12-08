// One-click unsubscribe from job match emails (spec §5). No JWT: the token in
// the link is the credential (verify_jwt = false in config.toml).
//   POST  — from the mail app's own "Unsubscribe" button (RFC 8058). 200.
//   GET   — the footer link. Turns emails off, then shows the website page
//           where the person can switch to weekly or turn them back on.
import { adminClient } from "../_shared/supabase.ts";

const SITE = (Deno.env.get("PUBLIC_SITE_URL") ?? "https://talentsouq.it.com").replace(/\/$/, "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  if (req.method !== "GET" && req.method !== "POST") return new Response("method not allowed", { status: 405 });

  let ok = false;
  if (UUID.test(token)) {
    const { data, error } = await adminClient().rpc("email_prefs_set_by_token", { p_token: token, p_on: false });
    if (error) console.error("email-unsubscribe", error);
    ok = data === true;
  }

  if (req.method === "POST") {
    return new Response(ok ? "unsubscribed" : "unknown link", { status: ok ? 200 : 404 });
  }
  const target = ok
    ? `${SITE}/email/preferences?t=${encodeURIComponent(token)}&done=1`
    : `${SITE}/email/preferences?invalid=1`;
  return new Response(null, { status: 303, headers: { Location: target, "Cache-Control": "no-store" } });
});
