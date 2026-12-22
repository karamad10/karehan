// Health summary for the external monitor (talentsouq-monitor on GitHub).
// Authenticated by the x-monitor-secret header against MONITOR_SECRET, and
// fails closed when it is unset. The service key never leaves Supabase: the
// monitor only ever sees this summary of counts, with no user data.
// verify_jwt = false in config.toml.
import { adminClient } from "../_shared/supabase.ts";
import { withOps } from "../_shared/ops.ts";
import { databaseLoad, type Health, problems } from "../_shared/ops-health.ts";

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Null when Supabase doesn't answer: a missing reading must not break the other checks. */
async function readDatabaseLoad() {
  try {
    const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/customer/v1/privileged/metrics`, {
      headers: { Authorization: `Basic ${btoa(`service_role:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`)}` },
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? databaseLoad(await res.text()) : null;
  } catch {
    return null;
  }
}

Deno.serve(withOps("ops-health", async (req) => {
    const secret = Deno.env.get("MONITOR_SECRET");
    if (!secret) return new Response("not configured", { status: 503 });
    if (!safeEqual(req.headers.get("x-monitor-secret") ?? "", secret)) {
      return new Response("unauthorized", { status: 401 });
    }

    const { data, error } = await adminClient().rpc("ops_health");
    const database = await readDatabaseLoad();
    if (error) {
      return new Response(JSON.stringify({ ok: false, problems: ["Database health query failed"] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const list = problems(data as Health, database);
    return new Response(JSON.stringify({ ok: list.length === 0, problems: list, health: { ...data, database } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}));
