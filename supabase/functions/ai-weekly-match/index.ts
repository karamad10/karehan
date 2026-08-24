// Weekly AI companion matcher. Invoked by pg_cron (invoke_ai_weekly_match).
// For every opted-in seeker and employer with a stored intent embedding, ranks
// candidates, writes a digest, and inserts an `ai_match` notification — all via
// the shared runMatchForUser (also used by the on-demand ai-run-match).
import { adminClient } from "../_shared/supabase.ts";
import { runMatchForUser } from "../_shared/match.ts";

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("AI_MATCH_SECRET");
    if (secret && req.headers.get("x-ai-match-secret") !== secret) {
      return new Response("unauthorized", { status: 401 });
    }
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return new Response("missing ANTHROPIC_API_KEY", { status: 500 });

    const admin = adminClient();
    let digests = 0;

    for (const audience of ["seeker", "employer"] as const) {
      const table = audience === "seeker" ? "job_seeker_profiles" : "employer_profiles";
      const { data: users } = await admin
        .from(table)
        .select("profile_id, intent_parsed")
        .eq("ai_match_enabled", true)
        .not("intent_embedding", "is", null);

      for (const u of users ?? []) {
        try {
          const intentSummary = (u.intent_parsed as { summary?: string } | null)?.summary ?? "";
          const result = await runMatchForUser(admin, anthropicKey, audience, u.profile_id, intentSummary);
          if (result) digests++;
        } catch (e) {
          console.error(`${audience} match failed`, u.profile_id, e);
        }
      }
    }

    return new Response(JSON.stringify({ digests }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-weekly-match", e);
    return new Response(String(e), { status: 500 });
  }
});
