import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isServiceRoleRequest } from "../_shared/supabase.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { providerUrl } from "../_shared/providers.ts";
import { withOps } from "../_shared/ops.ts";

const PREF_FLAG: Record<string, "app_status_updates" | "new_applicants" | "billing_alerts"> = {
  status_update: "app_status_updates",
  // An interview invite is an update on the seeker's own application, so it
  // honours the same toggle instead of falling through as always-on.
  interview_scheduled: "app_status_updates",
  application_received: "new_applicants",
  subscription_activated: "billing_alerts",
  payment_failed: "billing_alerts",
  subscription_canceled: "billing_alerts",
};

/**
 * Only the notification trigger may ask for a push to be sent.
 *
 * This used to compare `x-send-push-secret` against a `SEND_PUSH_SECRET` that
 * somebody had to set by hand and keep identical to `app.send_push_key` in the
 * Vault. The two drifted — the secret was set in June, the Vault value in
 * September — and every push since was a silent 401, because nothing reads the
 * reply. No notification had ever reached a phone.
 *
 * `isServiceRoleRequest` needs nothing kept in sync: the trigger already sends
 * the service-role token, and the platform verifies it before this runs.
 */
Deno.serve(withOps("send-push", async (req) => {
  try {
    if (!isServiceRoleRequest(req, { header: "x-send-push-secret", env: "SEND_PUSH_SECRET" })) {
      return new Response("unauthorized", { status: 401 });
    }
    const { notification } = await req.json();
    if (!notification?.user_id) return new Response("no notification", { status: 400 });
    const limited = await rateLimit("send-push", notification.user_id, LIMITS.pushPerRecipient);
    if (limited) return limited;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: prefs } = await supabase.from("notification_preferences").select("*").eq("user_id", notification.user_id).maybeSingle();
    const push = prefs?.push_enabled ?? true;
    const flag = PREF_FLAG[notification.type];
    const typeOn = flag ? (prefs?.[flag] ?? true) : true;
    if (!push || !typeOn) return new Response("muted", { status: 200 });

    const { data: tokens } = await supabase.from("push_tokens").select("token").eq("user_id", notification.user_id);
    const messages = (tokens ?? []).map((t: { token: string }) => ({
      to: t.token, sound: "default", title: notification.title, body: notification.body, data: notification.data ?? {},
    }));
    if (messages.length) {
      const pushRes = await fetch(providerUrl("expoPush"), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(messages),
      });
      if (!pushRes.ok) {
        console.error("Expo push failed", pushRes.status, await pushRes.text());
      }
    }
    return new Response(JSON.stringify({ sent: messages.length }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
}));
