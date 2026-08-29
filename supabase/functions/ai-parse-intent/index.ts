// Parse a user's free-text "scribble" into a structured MatchIntent (Claude
// Haiku) plus a semantic embedding (Voyage), and store both on their profile.
//
// Called from the mobile app after the user edits their intent and enables AI
// matching. Auth is the caller's own JWT — we resolve their user id from it and
// only ever write their own row. The weekly matcher (separate function) reads
// intent_parsed + intent_embedding from here.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, embed, CHEAP_MODEL } from "../_shared/ai.ts";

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
    ? "You extract structured job-search intent from a job seeker's free-text description of the roles they want, for a Gulf/GCC recruitment marketplace. Only include fields the text actually supports; leave arrays empty and salaries null when unstated. Mark a skill 'must' only when the person clearly requires it."
    : "You extract structured candidate-search intent from an employer's free-text description of who they want to hire, for a Gulf/GCC recruitment marketplace. Interpret the fields as requirements for candidates. Only include what the text supports; leave arrays empty and salaries null when unstated. Mark a skill 'must' only when clearly required.";
}

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    const voyageKey = Deno.env.get("VOYAGEAI_API_KEY");
    if (!anthropicKey || !voyageKey) return jsonResponse({ error: "missing AI provider keys" }, 500);

    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    // `answers` is the guided questionnaire (persisted so the form re-populates
    // and the CV helper can reuse it); `intentText` is the natural-language
    // description assembled from it (what Claude parses).
    const { audience, intentText, answers } = await req.json();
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

    const parsed = JSON.parse(await callClaude({
      apiKey: anthropicKey,
      model: CHEAP_MODEL,
      system: systemPrompt(audience),
      content: text.slice(0, 4000),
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
});
