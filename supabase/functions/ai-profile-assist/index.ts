// On-demand profile-building helpers powered by Claude.
//   { action: "cv" }  → drafts a professional CV summary + highlight bullets
//   { action: "bio" } → rewrites the seeker's bio to be more compelling
// Reads the caller's own profile (service role) using their JWT-resolved id and
// returns text suggestions the app lets them review before saving.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CV_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string", description: "A polished 2-3 sentence professional summary for the top of a CV." },
    highlights: { type: "array", items: { type: "string" }, description: "3-5 punchy, achievement-oriented CV bullet points." },
  },
  required: ["summary", "highlights"],
};

async function callClaude(key: string, body: Record<string, unknown>) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.stop_reason === "refusal") throw new Error("anthropic refused");
  const block = (json.content ?? []).find((b: { type: string }) => b.type === "text");
  if (!block?.text) throw new Error("no text block");
  return block.text as string;
}

// Compact, plain-text snapshot of the seeker's profile for the prompt.
function profileContext(p: any, exp: any[], edu: any[], skills: string[]): string {
  const lines: string[] = [];
  if (p?.headline) lines.push(`Headline: ${p.headline}`);
  if (p?.bio) lines.push(`Current bio: ${p.bio}`);
  if (p?.total_experience_years != null) lines.push(`Total experience: ${p.total_experience_years} years`);
  if (p?.education_level) lines.push(`Education level: ${p.education_level}${p?.field_of_study ? ` in ${p.field_of_study}` : ""}`);
  if (skills.length) lines.push(`Skills: ${skills.join(", ")}`);
  for (const e of exp.slice(0, 6)) {
    lines.push(`Experience: ${e.title ?? ""}${e.company ? ` at ${e.company}` : ""}${e.description ? ` — ${e.description}` : ""}`.trim());
  }
  for (const e of edu.slice(0, 4)) {
    lines.push(`Education: ${e.degree ?? ""}${e.institution ? ` at ${e.institution}` : ""}`.trim());
  }
  return lines.join("\n") || "No profile details provided yet.";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return json({ error: "missing ANTHROPIC_API_KEY" }, 500);
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "unauthorized" }, 401);

    const { action } = await req.json();
    if (action !== "cv" && action !== "bio") return json({ error: "bad action" }, 400);

    const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await asUser.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) return json({ error: "unauthorized" }, 401);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const [{ data: seeker }, { data: exp }, { data: edu }, { data: skillRows }] = await Promise.all([
      admin.from("job_seeker_profiles").select("headline, bio, total_experience_years, education_level, field_of_study").eq("profile_id", userId).maybeSingle(),
      admin.from("work_experience").select("title, company, description").eq("profile_id", userId).order("start_date", { ascending: false }),
      admin.from("education").select("degree, institution").eq("profile_id", userId),
      admin.from("job_seeker_skills").select("skills(name)").eq("profile_id", userId),
    ]);
    const skills = (skillRows ?? []).map((r: any) => r.skills?.name).filter(Boolean);
    const context = profileContext(seeker, exp ?? [], edu ?? [], skills);

    if (action === "bio") {
      const text = await callClaude(anthropicKey, {
        model: "claude-opus-4-8",
        max_tokens: 600,
        output_config: { effort: "low" },
        system: "You are a career coach for a Gulf/GCC recruitment app. Rewrite the job seeker's bio into a compelling, professional first-person summary of 2-4 sentences. Use only facts present in their profile — do not invent employers, titles, or achievements. Return only the bio text, no preamble.",
        messages: [{ role: "user", content: context }],
      });
      return json({ bio: text.trim() });
    }

    // action === "cv"
    const text = await callClaude(anthropicKey, {
      model: "claude-opus-4-8",
      max_tokens: 800,
      output_config: { effort: "low", format: { type: "json_schema", schema: CV_SCHEMA } },
      system: "You help a job seeker in the Gulf/GCC draft CV content. Write a professional summary and achievement-oriented highlight bullets, using only facts present in their profile — never invent employers, titles, metrics, or achievements. Prefer strong action verbs.",
      messages: [{ role: "user", content: context }],
    });
    return json(JSON.parse(text));
  } catch (e) {
    console.error("ai-profile-assist", e);
    return json({ error: String(e) }, 500);
  }
});
