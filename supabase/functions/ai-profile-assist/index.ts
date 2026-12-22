// On-demand profile-building helpers powered by Claude.
//   { action: "cv" }  → drafts a professional CV summary + highlight bullets
//   { action: "bio" } → rewrites the seeker's bio to be more compelling
// Reads the caller's own profile (service role) using their JWT-resolved id and
// returns text suggestions the app lets them review before saving.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, TEXT_MODEL } from "../_shared/ai.ts";
import { withOps } from "../_shared/ops.ts";
import { untrusted, dropInstructions, scrubDeep } from "../_shared/ai-guard.ts";

const CV_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string", description: "A polished 2-3 sentence professional summary for the top of a CV." },
    highlights: { type: "array", items: { type: "string" }, description: "3-5 punchy, achievement-oriented CV bullet points." },
  },
  required: ["summary", "highlights"],
};

// Compact, plain-text snapshot of the seeker's profile for the prompt. Includes
// the guided questionnaire answers (intent_answers) when present — the role,
// priorities, and achievements the user gave are strong CV material.
function profileContext(p: any, exp: any[], edu: any[], skills: string[]): string {
  const lines: string[] = [];
  if (p?.headline) lines.push(`Headline: ${p.headline}`);
  if (p?.bio) lines.push(`Current bio: ${p.bio}`);
  if (p?.total_experience_years != null) lines.push(`Total experience: ${p.total_experience_years} years`);
  if (p?.education_level) lines.push(`Education level: ${p.education_level}${p?.field_of_study ? ` in ${p.field_of_study}` : ""}`);
  if (skills.length) lines.push(`Skills: ${skills.join(", ")}`);
  const a = p?.intent_answers ?? null;
  if (a) {
    if (a.role) lines.push(`Target role: ${a.role}`);
    if (Array.isArray(a.skills) && a.skills.length) lines.push(`Highlighted skills: ${a.skills.join(", ")}`);
    if (a.priorities) lines.push(`What they value: ${a.priorities}`);
    if (a.achievements) lines.push(`Achievements (their words): ${a.achievements}`);
  }
  for (const e of exp.slice(0, 6)) {
    lines.push(`Experience: ${e.title ?? ""}${e.company ? ` at ${e.company}` : ""}${e.description ? ` — ${e.description}` : ""}`.trim());
  }
  for (const e of edu.slice(0, 4)) {
    lines.push(`Education: ${e.degree ?? ""}${e.institution ? ` at ${e.institution}` : ""}`.trim());
  }
  return lines.join("\n") || "No profile details provided yet.";
}

Deno.serve(withOps("ai-profile-assist", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return jsonResponse({ error: "missing ANTHROPIC_API_KEY" }, 500);

    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);
    const limited = await rateLimit("ai-profile-assist", userId, LIMITS.aiDraft);
    if (limited) return limited;

    const { action } = await req.json().catch(() => ({})); // broken JSON → 400 below, not a 500
    if (action !== "cv" && action !== "bio") return jsonResponse({ error: "bad action" }, 400);

    const admin = adminClient();
    const [{ data: seeker }, { data: exp }, { data: edu }, { data: skillRows }] = await Promise.all([
      admin.from("job_seeker_profiles").select("headline, bio, total_experience_years, education_level, field_of_study, intent_answers").eq("profile_id", userId).maybeSingle(),
      admin.from("work_experience").select("title, company, description").eq("profile_id", userId).order("start_date", { ascending: false }),
      admin.from("education").select("degree, institution").eq("profile_id", userId),
      admin.from("job_seeker_skills").select("skills(name)").eq("profile_id", userId),
    ]);
    const skills = (skillRows ?? []).map((r: any) => r.skills?.name).filter(Boolean);
    const context = profileContext(seeker, exp ?? [], edu ?? [], skills);

    if (action === "bio") {
      const text = await callClaude({
        apiKey: anthropicKey,
        model: TEXT_MODEL,
        maxTokens: 600,
        effort: "low",
        system: "You are a career coach for a Gulf/GCC recruitment app. Rewrite the job seeker's bio into a compelling, professional first-person summary of 2-4 sentences. Use only facts present in their profile — do not invent employers, titles, or achievements. Return only the bio text, no preamble.",
        content: untrusted("seeker_profile", context),
      });
      return jsonResponse({ bio: dropInstructions(text.trim()) ?? "" });
    }

    // action === "cv"
    const text = await callClaude({
      apiKey: anthropicKey,
      model: TEXT_MODEL,
      maxTokens: 800,
      effort: "low",
      schema: CV_SCHEMA,
      system: "You help a job seeker in the Gulf/GCC draft CV content. Write a professional summary and achievement-oriented highlight bullets, using only facts present in their profile — never invent employers, titles, metrics, or achievements. Prefer strong action verbs.",
      content: untrusted("seeker_profile", context),
    });
    return jsonResponse(scrubDeep(JSON.parse(text)));
  } catch (e) {
    console.error("ai-profile-assist", e);
    return jsonResponse({ error: String(e) }, 500);
  }
}));
