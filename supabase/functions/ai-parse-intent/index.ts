// Parse a user's free-text "scribble" into a structured MatchIntent (Claude
// Haiku) plus a semantic embedding (Voyage), and store both on their profile.
//
// Called from the mobile app after the user edits their intent and enables AI
// matching. Auth is the caller's own JWT — we resolve their user id from it and
// only ever write their own row. The weekly matcher (separate function) reads
// intent_parsed + intent_embedding from here.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, embed, CHEAP_MODEL } from "../_shared/ai.ts";
import { withOps } from "../_shared/ops.ts";
import { untrusted } from "../_shared/ai-guard.ts";

// JSON Schema for Claude structured outputs — mirrors matchIntentSchema in
// @talentsouq/shared (kept in sync by hand; Deno functions can't import the
// workspace package). additionalProperties:false + required are mandatory for
// structured outputs; numeric/length constraints aren't supported and are
// enforced by the shared zod schema on read instead.
const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "freelance"];
const LOCATION_MODES = ["on_site", "remote", "hybrid"];
const EXPERIENCE_LEVELS = ["entry", "mid", "senior", "executive"];
const EDUCATION_LEVELS = ["high_school", "diploma", "bachelors", "masters", "phd"];

const INTENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string", description: "1-2 sentence normalization of what the person wants; this is what we embed." },
    skills: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          term: { type: "string" },
          weight: { type: "string", enum: ["must", "nice"] },
        },
        required: ["term", "weight"],
      },
    },
    categories: { type: "array", items: { type: "string" } },
    employmentTypes: { type: "array", items: { type: "string", enum: EMPLOYMENT_TYPES } },
    locationModes: { type: "array", items: { type: "string", enum: LOCATION_MODES } },
    locations: { type: "array", items: { type: "string" } },
    experienceLevels: { type: "array", items: { type: "string", enum: EXPERIENCE_LEVELS } },
    educationLevels: { type: "array", items: { type: "string", enum: EDUCATION_LEVELS } },
    salaryMin: { type: ["integer", "null"] },
    salaryMax: { type: ["integer", "null"] },
  },
  required: [
    "summary", "skills", "categories", "employmentTypes", "locationModes",
    "locations", "experienceLevels", "educationLevels", "salaryMin", "salaryMax",
  ],
};

function systemPrompt(audience: "seeker" | "employer"): string {
  return audience === "seeker"
    ? "You extract structured job-search intent from a job seeker's free-text description of the roles they want, for a Gulf/GCC recruitment marketplace. Only include fields the text actually supports; leave arrays empty and salaries null when unstated. Mark a skill 'must' only when the person clearly requires it. When a PROFILE section is given, it is the person's own CV data: keep their job title exactly as written there or in the request (acronyms such as CHRO or CFO stay as they are, never re-worded as 'Senior HR manager'), take the seniority from that title, fix obvious typos in the requested role using the profile (e.g. 'He manager' for an HR leader means HR), and prefer their concrete profile skills over generic soft skills like teamwork. The summary must name their real title and two or three of their real skills."
    : "You extract structured candidate-search intent from an employer's free-text description of who they want to hire, for a Gulf/GCC recruitment marketplace. Interpret the fields as requirements for candidates. Only include what the text supports; leave arrays empty and salaries null when unstated. Mark a skill 'must' only when clearly required.";
}

/** Current title, recent titles and skills from the seeker's profile, as plain lines. */
async function seekerContext(admin: ReturnType<typeof adminClient>, userId: string): Promise<string> {
  const [{ data: seeker }, { data: jobs }, { data: skills }] = await Promise.all([
    admin.from("job_seeker_profiles").select("headline, total_experience_years").eq("profile_id", userId).maybeSingle(),
    admin.from("work_experience").select("title, company, is_current").eq("profile_id", userId).order("start_date", { ascending: false }).limit(3),
    admin.from("job_seeker_skills").select("skills(name)").eq("profile_id", userId).limit(25),
  ]);
  const lines: string[] = [];
  if (seeker?.headline) lines.push(`Headline: ${seeker.headline}`);
  for (const j of jobs ?? []) lines.push(`${j.is_current ? "Current role" : "Previous role"}: ${j.title}${j.company ? ` at ${j.company}` : ""}`);
  if (seeker?.total_experience_years != null) lines.push(`Experience: ${seeker.total_experience_years} years`);
  const names = (skills ?? []).map((r: { skills: { name: string } | null }) => r.skills?.name).filter(Boolean);
  if (names.length) lines.push(`Skills: ${names.join(", ")}`);
  return lines.join("\n");
}

Deno.serve(withOps("ai-parse-intent", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    const voyageKey = Deno.env.get("VOYAGEAI_API_KEY");
    if (!anthropicKey || !voyageKey) return jsonResponse({ error: "missing AI provider keys" }, 500);

    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);
    const limited = await rateLimit("ai-parse-intent", userId, LIMITS.aiDraft);
    if (limited) return limited;

    // `answers` is the guided questionnaire (persisted so the form re-populates
    // and the CV helper can reuse it); `intentText` is the natural-language
    // description assembled from it (what Claude parses).
    const { audience, intentText, answers } = await req.json().catch(() => ({})); // broken JSON → 400 below, not a 500
    if (audience !== "seeker" && audience !== "employer") return jsonResponse({ error: "bad audience" }, 400);

    const admin = adminClient();
    const table = audience === "seeker" ? "job_seeker_profiles" : "employer_profiles";

    const text = (intentText ?? "").toString().trim();
    // Empty → clear the parse and disable matching, so we never rank on stale intent.
    if (!text) {
      await admin.from(table).update({
        intent_text: null, intent_parsed: null, intent_embedding: null, intent_answers: null,
        intent_parsed_at: new Date().toISOString(), ai_match_enabled: false,
      }).eq("profile_id", userId);
      return jsonResponse({ cleared: true });
    }

    // A seeker's own profile goes in as context, so "Senior He manager" from a
    // hurried questionnaire still comes out as the CHRO the CV says they are.
    const context = audience === "seeker" ? await seekerContext(admin, userId) : "";
    const parsed = JSON.parse(await callClaude({
      apiKey: anthropicKey,
      model: CHEAP_MODEL,
      system: systemPrompt(audience),
      content: `REQUEST:\n${untrusted("request", text.slice(0, 4000))}${context ? `\n\nPROFILE:\n${untrusted("seeker_profile", context)}` : ""}`,
      schema: INTENT_SCHEMA,
    }));
    const vector = await embed(voyageKey, parsed.summary ?? text);

    const { error } = await admin.from(table).update({
      intent_text: text,
      intent_parsed: parsed,
      intent_answers: answers ?? null,
      intent_embedding: JSON.stringify(vector), // pgvector accepts the JSON-array text form
      intent_parsed_at: new Date().toISOString(),
    }).eq("profile_id", userId);
    if (error) throw new Error(`db update: ${error.message}`);

    return jsonResponse({ parsed });
  } catch (e) {
    console.error("ai-parse-intent", e);
    return jsonResponse({ error: String(e) }, 500);
  }
}));
