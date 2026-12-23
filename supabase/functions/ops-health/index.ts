// Health summary for the external monitor (talentsouq-monitor on GitHub).
// Authenticated by the x-monitor-secret header against MONITOR_SECRET, and
// fails closed when it is unset. The service key never leaves Supabase: the
// monitor only ever sees this summary of counts, with no user data.
// It also reports when our own 10-minute check (ops-alert) has gone quiet.
// verify_jwt = false in config.toml.
import { adminClient } from "../_shared/supabase.ts";
import { withOps } from "../_shared/ops.ts";
import { readHealth } from "../_shared/ops-read.ts";
import { silentProblem } from "../_shared/ops-alert.ts";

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

  const admin = adminClient();
  const [{ checks, health }, { data: run }] = await Promise.all([
    readHealth(admin),
    admin.from("ops_alert_runs").select("last_run_at").maybeSingle(),
  ]);
  const problems = checks.filter((c) => !c.ok).map((c) => c.detail);
  const silent = silentProblem(run?.last_run_at ?? null, new Date());
  if (silent) problems.push(silent);

  return new Response(JSON.stringify({ ok: problems.length === 0, problems, ...(health ? { health } : {}) }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}));
