import { isServiceRoleRequest } from "../_shared/supabase.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { providerUrl } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";
// Minimal transactional-email sender (Resend). Invoked by DB triggers via
// net.http_post with { to, subject, html }. Auth is a shared secret header,
// mirroring send-push. No-ops cleanly if RESEND_API_KEY isn't set so the app
// never breaks when email isn't configured yet.
Deno.serve(withOps("send-email", async (req) => {
  try {
    // Fails CLOSED. See isServiceRoleRequest(): the old `if (secret && ...)`
    // guard disappeared entirely whenever SEND_EMAIL_SECRET was unset.
    if (!isServiceRoleRequest(req, { header: "x-send-email-secret", env: "SEND_EMAIL_SECRET" })) {
      return new Response("unauthorized", { status: 401 });
    }

    const { to, subject, html } = await req.json();
    if (!to || !subject || !html) return new Response("missing fields", { status: 400 });
    // A runaway trigger must not flood one inbox (or burn the Resend quota).
    const limited = await rateLimit("send-email", String(to).toLowerCase(), LIMITS.emailPerRecipient);
    if (limited) return limited;

    const apiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("EMAIL_FROM") ?? "TalentSouq <noreply@talentsouq.it.com>";
    if (!apiKey) {
      // Not configured yet — accept and drop so the trigger doesn't error/retry.
      console.warn("RESEND_API_KEY not set; skipping email to", to);
      return new Response(JSON.stringify({ skipped: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    const res = await fetch(providerUrl("resend"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to, subject, html }),
    });
    if (!res.ok) {
      console.error("Resend failed", res.status, await res.text());
      return new Response("send failed", { status: 502 });
    }
    return new Response(JSON.stringify({ sent: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
}));
