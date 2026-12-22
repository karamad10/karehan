// Unsubscribe from job match emails (spec §5). No JWT: the token in the link
// is the credential (verify_jwt = false in config.toml).
//   POST  — the mail app's own "Unsubscribe" button (RFC 8058 one-click).
//           Turns emails off; 200.
//   GET   — someone (or something) opened the link. Changes nothing: corporate
//           mail scanners (Outlook Safe Links, Mimecast, …) fetch every link
//           in an email, and a GET that unsubscribed would silently switch
//           people off. It opens the website page, where one tap confirms.
import { adminClient } from "../_shared/supabase.ts";
import { withOps } from "../_shared/ops.ts";

const SITE = (Deno.env.get("PUBLIC_SITE_URL") ?? "https://talentsouq.it.com").replace(/\/$/, "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(withOps("email-unsubscribe", async (req) => {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  const valid = UUID.test(token);

  if (req.method === "GET") {
    const target = valid
      ? `${SITE}/email/preferences?t=${encodeURIComponent(token)}&unsubscribe=1`
      : `${SITE}/email/preferences?invalid=1`;
    return new Response(null, { status: 303, headers: { Location: target, "Cache-Control": "no-store" } });
  }
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  let ok = false;
  if (valid) {
    const { data, error } = await adminClient().rpc("email_prefs_set_by_token", { p_token: token, p_on: false });
    if (error) console.error("email-unsubscribe", error);
    ok = data === true;
  }
  return new Response(ok ? "unsubscribed" : "unknown link", { status: ok ? 200 : 404 });
}));
