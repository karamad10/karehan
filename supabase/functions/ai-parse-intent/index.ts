// Parse a user's free-text "scribble" into a structured MatchIntent (Claude
// Haiku) plus a semantic embedding (Voyage), and store both on their profile.
//
// Called from the mobile app after the user edits their intent and enables AI
// matching. Auth is the caller's own JWT — we resolve their user id from it and
// only ever write their own row. The weekly matcher (separate function) reads
// intent_parsed + intent_embedding from here.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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

async function parseIntent(anthropicKey: string, audience: "seeker" | "employer", text: string) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": anthropicKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      system: systemPrompt(audience),
      output_config: { format: { type: "json_schema", schema: INTENT_SCHEMA } },
      messages: [{ role: "user", content: text }],
    }),
  });
  if (!res.ok) throw new Error(`anthropic ${res.status}: ${await res.text()}`);
  const body = await res.json();
  if (body.stop_reason === "refusal") throw new Error("anthropic refused to parse intent");
  const textBlock = (body.content ?? []).find((b: { type: string }) => b.type === "text");
  if (!textBlock?.text) throw new Error("anthropic returned no text block");
  return JSON.parse(textBlock.text);
}

async function embed(voyageKey: string, text: string): Promise<number[]> {
  const res = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: { authorization: `Bearer ${voyageKey}`, "content-type": "application/json" },
    body: JSON.stringify({ input: [text], model: "voyage-3", input_type: "document" }),
  });
  if (!res.ok) throw new Error(`voyage ${res.status}: ${await res.text()}`);
  const body = await res.json();
  const vec = body?.data?.[0]?.embedding;
  if (!Array.isArray(vec)) throw new Error("voyage returned no embedding");
  return vec;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    const voyageKey = Deno.env.get("VOYAGEAI_API_KEY");
    if (!anthropicKey || !voyageKey) return json({ error: "missing AI provider keys" }, 500);

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "unauthorized" }, 401);

    const { audience, intentText } = await req.json();
    if (audience !== "seeker" && audience !== "employer") return json({ error: "bad audience" }, 400);

    // Resolve the caller from their JWT; write with service role.
    const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await asUser.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) return json({ error: "unauthorized" }, 401);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const table = audience === "seeker" ? "job_seeker_profiles" : "employer_profiles";

    const text = (intentText ?? "").toString().trim();
    // Empty scribble → clear the parse and disable matching, so we never rank on stale intent.
    if (!text) {
      await admin.from(table).update({
        intent_text: null, intent_parsed: null, intent_embedding: null,
        intent_parsed_at: new Date().toISOString(), ai_match_enabled: false,
      }).eq("profile_id", userId);
      return json({ cleared: true });
    }

    const parsed = await parseIntent(anthropicKey, audience, text.slice(0, 4000));
    const vector = await embed(voyageKey, parsed.summary ?? text);

    const { error } = await admin.from(table).update({
      intent_text: text,
      intent_parsed: parsed,
      intent_embedding: JSON.stringify(vector), // pgvector accepts the JSON-array text form
      intent_parsed_at: new Date().toISOString(),
    }).eq("profile_id", userId);
    if (error) throw new Error(`db update: ${error.message}`);

    return json({ parsed });
  } catch (e) {
    console.error("ai-parse-intent", e);
    return json({ error: String(e) }, 500);
  }
});
