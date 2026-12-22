// Health summary for the external monitor (talentsouq-monitor on GitHub).
// Authenticated by the x-monitor-secret header against MONITOR_SECRET, and
// fails closed when it is unset. The service key never leaves Supabase: the
// monitor only ever sees this summary of counts, with no user data.
// verify_jwt = false in config.toml.
import { adminClient } from "../_shared/supabase.ts";
import { withOps } from "../_shared/ops.ts";
import { type Health, problems } from "../_shared/ops-health.ts";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(withOps("ops-health", async (req) => {
    const secret = Deno.env.get("MONITOR_SECRET");
    if (!secret) return new Response("not configured", { status: 503 });
    if (!safeEqual(req.headers.get("x-monitor-secret") ?? "", secret)) {
      return new Response("unauthorized", { status: 401 });
    }

    const { data, error } = await adminClient().rpc("ops_health");
    if (error) {
      return new Response(JSON.stringify({ ok: false, problems: ["Database health query failed"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const list = problems(data as Health);
    return new Response(JSON.stringify({ ok: list.length === 0, problems: list, health: data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}));
