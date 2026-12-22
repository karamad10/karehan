// Shared matching logic: rank a single user's candidates, have Claude write a
// short digest, and persist it (ai_match_digests row + an ai_match notification
// that the existing push pipeline delivers). Used by both the weekly cron
// (ai-weekly-match) and the on-demand "Show me jobs now" button (ai-run-match).
import { type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { callClaude, TEXT_MODEL } from "./ai.ts";
import { untrusted, dropInstructions } from "./ai-guard.ts";

export const MAX_MATCHES = 5;

export type RankedMatch = { id: string; label: string; sub: string | null; score: number };
export type Audience = "seeker" | "employer";

const DIGEST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    reasons: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "reasons"],
};

// One Claude call: an overall blurb + a one-line reason per match. Falls back to
// a deterministic blurb if the model is unavailable/refuses.
async function writeDigest(anthropicKey: string, audience: Audience, intentSummary: string, matches: RankedMatch[]) {
  const fallback = () => ({
    summary:
      audience === "seeker"
        ? `I found ${matches.length} role${matches.length === 1 ? "" : "s"} that fit what you're after.`
        : `I found ${matches.length} candidate${matches.length === 1 ? "" : "s"} worth a look.`,
    reasons: matches.map((m) => `Strong match (${Math.round(m.score * 100)}%)`),
  });
  try {
    const list = matches
      .map((m, i) => `${i + 1}. ${m.label}${m.sub ? ` — ${m.sub}` : ""} (fit ${Math.round(m.score * 100)}%)`)
      .join("\n");
    const system =
      audience === "seeker"
        ? "You are a warm, concise job-search companion for a Gulf/GCC recruitment app. Write a 1-2 sentence friendly summary of these job matches, then a short one-line reason per match tying it to what the seeker wants. Never invent details beyond what's given."
        : "You are a concise hiring companion for a Gulf/GCC recruitment app. Write a 1-2 sentence summary of these candidate matches for the employer, then a short one-line reason per match. Never invent details beyond what's given.";
    const out = JSON.parse(await callClaude({
      apiKey: anthropicKey, model: TEXT_MODEL, maxTokens: 700, effort: "low", schema: DIGEST_SCHEMA,
      system, content: `What they want:\n${untrusted("request", intentSummary)}\n\nMatches:\n${untrusted("matches", list)}\n\nReturn exactly ${matches.length} reasons, in order.`,
    }));
    const reasons: string[] = Array.isArray(out.reasons) ? out.reasons : [];
    if (!out.summary || reasons.length < matches.length) return fallback();
    return { summary: dropInstructions(String(out.summary)) ?? fallback().summary, reasons: reasons.map((r) => dropInstructions(String(r)) ?? "") };
  } catch (e) {
    console.error("writeDigest fallback", e);
    return fallback();
  }
}

async function persist(admin: SupabaseClient, userId: string, audience: Audience, ranked: RankedMatch[], reasons: string[], summary: string) {
  const matches = ranked.map((m, i) => ({ id: m.id, score: m.score, reason: (reasons[i] ?? "").slice(0, 300) }));
  const { data: digest, error } = await admin
    .from("ai_match_digests")
    .insert({ user_id: userId, audience, matches, summary })
    .select("id")
    .single();
  if (error) throw error;
  await admin.from("notifications").insert({
    user_id: userId,
    type: "ai_match",
    title: audience === "seeker"
      ? `${matches.length} new job match${matches.length === 1 ? "" : "es"}`
      : `${matches.length} candidate match${matches.length === 1 ? "" : "es"}`,
    body: summary,
    data: { audience, digestId: digest.id },
  });
  return { digestId: digest.id as string, matches, summary };
}

// Rank one user's candidates, write + persist the digest. Returns null when
// there are no matches (nothing is written). `intentSummary` is the user's
// parsed intent summary, used to flavour the digest copy.
export async function runMatchForUser(
  admin: SupabaseClient,
  anthropicKey: string,
  audience: Audience,
  userId: string,
  intentSummary: string,
) {
  const rpc = audience === "seeker" ? "ai_match_jobs_for_seeker" : "ai_match_candidates_for_employer";
  const arg = audience === "seeker" ? { p_seeker: userId, p_limit: MAX_MATCHES } : { p_employer: userId, p_limit: MAX_MATCHES };
  const { data: rows } = await admin.rpc(rpc, arg);
  const ranked: RankedMatch[] = (rows ?? []).map((r: Record<string, unknown>) =>
    audience === "seeker"
      ? { id: r.job_id as string, label: r.title as string, sub: (r.company_name as string) ?? null, score: r.similarity as number }
      : { id: r.seeker_id as string, label: (r.full_name as string) ?? "Candidate", sub: (r.headline as string) ?? null, score: r.similarity as number },
  );
  if (!ranked.length) return null;
  const { summary, reasons } = await writeDigest(anthropicKey, audience, intentSummary, ranked);
  return await persist(admin, userId, audience, ranked, reasons, summary);
}
