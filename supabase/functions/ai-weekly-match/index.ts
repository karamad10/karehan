// Weekly AI companion matcher. Invoked by pg_cron (invoke_ai_weekly_match).
// For every opted-in seeker and employer with a stored intent embedding:
//   1. rank candidates in Postgres (ai_match_* RPCs, hnsw cosine index),
//   2. have Claude write a short "here's what I found & why" digest,
//   3. store the digest (ai_match_digests) and insert an `ai_match` notification
//      — which the existing notifications→Expo Push trigger delivers.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MAX_MATCHES = 5;

type RankedMatch = { id: string; label: string; sub: string | null; score: number };

// One Claude call per user: an overall blurb + a one-line reason per match.
// Falls back to a deterministic blurb if the model is unavailable/refuses.
async function writeDigest(
  anthropicKey: string,
  audience: "seeker" | "employer",
  intentSummary: string,
  matches: RankedMatch[],
): Promise<{ summary: string; reasons: string[] }> {
  const fallback = () => ({
    summary:
      audience === "seeker"
        ? `I found ${matches.length} role${matches.length === 1 ? "" : "s"} that fit what you're after.`
        : `I found ${matches.length} candidate${matches.length === 1 ? "" : "s"} worth a look.`,
    reasons: matches.map((m) => `Strong match (${Math.round(m.score * 100)}%)`),
  });

  try {
    const schema = {
      type: "object",
      additionalProperties: false,
      properties: {
        summary: { type: "string" },
        reasons: { type: "array", items: { type: "string" } },
      },
      required: ["summary", "reasons"],
    };
    const list = matches
      .map((m, i) => `${i + 1}. ${m.label}${m.sub ? ` — ${m.sub}` : ""} (fit ${Math.round(m.score * 100)}%)`)
      .join("\n");
    const system =
      audience === "seeker"
        ? "You are a warm, concise job-search companion for a Gulf/GCC recruitment app. Write a 1-2 sentence friendly summary of this week's job matches, then a short one-line reason per match tying it to what the seeker wants. Never invent details beyond what's given."
        : "You are a concise hiring companion for a Gulf/GCC recruitment app. Write a 1-2 sentence summary of this week's candidate matches for the employer, then a short one-line reason per match. Never invent details beyond what's given.";

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": anthropicKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-opus-4-8",
        max_tokens: 700,
        output_config: { effort: "low", format: { type: "json_schema", schema } },
        system,
        messages: [{ role: "user", content: `What they want: ${intentSummary}\n\nMatches:\n${list}\n\nReturn exactly ${matches.length} reasons, in order.` }],
      }),
    });
    if (!res.ok) throw new Error(`anthropic ${res.status}`);
    const body = await res.json();
    if (body.stop_reason === "refusal") throw new Error("refused");
    const textBlock = (body.content ?? []).find((b: { type: string }) => b.type === "text");
    const out = JSON.parse(textBlock?.text ?? "{}");
    const reasons: string[] = Array.isArray(out.reasons) ? out.reasons : [];
    if (!out.summary || reasons.length < matches.length) return fallback();
    return { summary: String(out.summary), reasons: reasons.map(String) };
  } catch (e) {
    console.error("writeDigest fallback", e);
    return fallback();
  }
}

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("AI_MATCH_SECRET");
    if (secret && req.headers.get("x-ai-match-secret") !== secret) {
      return new Response("unauthorized", { status: 401 });
    }
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return new Response("missing ANTHROPIC_API_KEY", { status: 500 });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    let digests = 0;

    // --- Seekers ---
    const { data: seekers } = await admin
      .from("job_seeker_profiles")
      .select("profile_id, intent_parsed")
      .eq("ai_match_enabled", true)
      .not("intent_embedding", "is", null);

    for (const s of seekers ?? []) {
      try {
        const { data: rows } = await admin.rpc("ai_match_jobs_for_seeker", { p_seeker: s.profile_id, p_limit: MAX_MATCHES });
        const ranked: RankedMatch[] = (rows ?? []).map((r: any) => ({ id: r.job_id, label: r.title, sub: r.company_name, score: r.similarity }));
        if (!ranked.length) continue;
        const intentSummary = (s.intent_parsed as { summary?: string } | null)?.summary ?? "";
        const { summary, reasons } = await writeDigest(anthropicKey, "seeker", intentSummary, ranked);
        await persist(admin, s.profile_id, "seeker", ranked, reasons, summary);
        digests++;
      } catch (e) {
        console.error("seeker match failed", s.profile_id, e);
      }
    }

    // --- Employers ---
    const { data: employers } = await admin
      .from("employer_profiles")
      .select("profile_id, intent_parsed")
      .eq("ai_match_enabled", true)
      .not("intent_embedding", "is", null);

    for (const emp of employers ?? []) {
      try {
        const { data: rows } = await admin.rpc("ai_match_candidates_for_employer", { p_employer: emp.profile_id, p_limit: MAX_MATCHES });
        const ranked: RankedMatch[] = (rows ?? []).map((r: any) => ({ id: r.seeker_id, label: r.full_name ?? "Candidate", sub: r.headline, score: r.similarity }));
        if (!ranked.length) continue;
        const intentSummary = (emp.intent_parsed as { summary?: string } | null)?.summary ?? "";
        const { summary, reasons } = await writeDigest(anthropicKey, "employer", intentSummary, ranked);
        await persist(admin, emp.profile_id, "employer", ranked, reasons, summary);
        digests++;
      } catch (e) {
        console.error("employer match failed", emp.profile_id, e);
      }
    }

    return new Response(JSON.stringify({ digests }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-weekly-match", e);
    return new Response(String(e), { status: 500 });
  }
});

// Write the digest row + a notification (which triggers the push pipeline).
async function persist(
  admin: ReturnType<typeof createClient>,
  userId: string,
  audience: "seeker" | "employer",
  ranked: RankedMatch[],
  reasons: string[],
  summary: string,
) {
  const matches = ranked.map((m, i) => ({ id: m.id, score: m.score, reason: (reasons[i] ?? "").slice(0, 300) }));
  const { data: digest, error: digestErr } = await admin
    .from("ai_match_digests")
    .insert({ user_id: userId, audience, matches, summary })
    .select("id")
    .single();
  if (digestErr) throw digestErr;

  await admin.from("notifications").insert({
    user_id: userId,
    type: "ai_match",
    title: audience === "seeker" ? `${matches.length} new job match${matches.length === 1 ? "" : "es"}` : `${matches.length} candidate match${matches.length === 1 ? "" : "es"}`,
    body: summary,
    data: { audience, digestId: digest.id },
  });
}
