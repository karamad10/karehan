// On-demand "Show me jobs now" — runs the matcher for the calling user and
// returns the fresh digest. Rate-limited to once per 7 days per user to control
// LLM cost (the automatic Monday digest is separate). Auth is the caller's JWT.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { runMatchForUser } from "../_shared/match.ts";

const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return jsonResponse({ error: "missing ANTHROPIC_API_KEY" }, 500);

    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    const { audience } = await req.json();
    if (audience !== "seeker" && audience !== "employer") return jsonResponse({ error: "bad audience" }, 400);

    const admin = adminClient();
    const table = audience === "seeker" ? "job_seeker_profiles" : "employer_profiles";

    const { data: profile } = await admin
      .from(table)
      .select("intent_parsed, intent_embedding, last_manual_match_at")
      .eq("profile_id", userId)
      .maybeSingle();

    if (!profile?.intent_embedding) {
      return jsonResponse({ error: "not_set_up", message: "Describe what you're looking for first." }, 400);
    }

    // Local dev escape hatch: AI_MATCH_DISABLE_COOLDOWN lets you tap the button
    // repeatedly while testing. Never set in production, so the limit still holds
    // there (and we don't stamp last_manual_match_at when bypassed, so the UI
    // keeps the button available).
    const bypass = (Deno.env.get("AI_MATCH_DISABLE_COOLDOWN") ?? "") !== "";

    // Rate limit: one manual run per 7 days.
    const last = profile.last_manual_match_at ? new Date(profile.last_manual_match_at).getTime() : 0;
    const elapsed = Date.now() - last;
    if (!bypass && last && elapsed < COOLDOWN_MS) {
      return jsonResponse(
        { error: "rate_limited", nextAvailableAt: new Date(last + COOLDOWN_MS).toISOString() },
        429,
      );
    }

    const intentSummary = (profile.intent_parsed as { summary?: string } | null)?.summary ?? "";
    const result = await runMatchForUser(admin, anthropicKey, audience, userId, intentSummary);

    // Only spend the weekly slot when we actually produced matches (the LLM
    // digest cost is only incurred on a non-empty result).
    if (result) {
      if (!bypass) {
        await admin.from(table).update({ last_manual_match_at: new Date().toISOString() }).eq("profile_id", userId);
      }
      return jsonResponse({ ran: true, ...result, ...(bypass ? {} : { nextAvailableAt: new Date(Date.now() + COOLDOWN_MS).toISOString() }) });
    }
    return jsonResponse({ ran: true, empty: true, matches: [] });
  } catch (e) {
    console.error("ai-run-match", e);
    return jsonResponse({ error: String(e) }, 500);
  }
});
