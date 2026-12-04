import { z } from "zod";
import { EDUCATION_LEVELS, EXPERIENCE_LEVELS } from "./seeker-attributes";
import { EMPLOYMENT_TYPES, LOCATION_MODES } from "./job-types";

// The structured "intent" the AI extracts from a user's free-text scribble.
// Claude (Haiku) fills this from `intent_text`; the shape deliberately mirrors
// the existing filter inputs (jobs-query / candidate-query) so the weekly
// matcher can feed it straight into the deterministic pre-filters, then rank
// what's left by embedding similarity.
//
// Shared by both audiences: a seeker describing the jobs they want, and an
// employer describing the candidates they want. Every field is optional — a
// sparse scribble yields a sparse intent, and the matcher treats missing
// fields as "no constraint".

// A skill/keyword the AI pulled out, tagged by how much it matters. `must`
// signals become hard filters in the matcher; `nice` signals only boost rank.
export const intentSkillSchema = z.object({
  term: z.string().trim().min(1).max(60),
  weight: z.enum(["must", "nice"]).default("nice"),
});
export type IntentSkill = z.infer<typeof intentSkillSchema>;

export const matchIntentSchema = z.object({
  // 1–2 sentence normalization of what the person is after — used as the
  // text we embed, and shown back to the user as "here's what I understood".
  summary: z.string().trim().min(1).max(400),
  skills: z.array(intentSkillSchema).max(30).default([]),
  categories: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
  employmentTypes: z.array(z.enum(EMPLOYMENT_TYPES)).max(EMPLOYMENT_TYPES.length).default([]),
  locationModes: z.array(z.enum(LOCATION_MODES)).max(LOCATION_MODES.length).default([]),
  // Free-text places the person mentioned ("Dubai", "GCC", "remote in KSA").
  locations: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  experienceLevels: z.array(z.enum(EXPERIENCE_LEVELS)).max(EXPERIENCE_LEVELS.length).default([]),
  educationLevels: z.array(z.enum(EDUCATION_LEVELS)).max(EDUCATION_LEVELS.length).default([]),
  salaryMin: z.number().int().positive().max(100_000_000).optional().nullable(),
  salaryMax: z.number().int().positive().max(100_000_000).optional().nullable(),
});
export type MatchIntent = z.infer<typeof matchIntentSchema>;

// A single ranked result inside an ai_match_digests row. `id` points at a job
// (seeker audience) or a seeker profile_id (employer audience).
export const matchResultSchema = z.object({
  id: z.string().uuid(),
  score: z.number().min(0).max(1),
  reason: z.string().trim().max(300),
});
export type MatchResult = z.infer<typeof matchResultSchema>;

export const MATCH_AUDIENCES = ["seeker", "employer"] as const;
export type MatchAudience = (typeof MATCH_AUDIENCES)[number];

// Embedding provider contract, kept here so the parse fn and matcher agree.
// Voyage AI `voyage-3` → 1024 dims (matches the vector(1024) columns).
export const EMBEDDING_DIMENSIONS = 1024;

// The guided questionnaire — the primary, intuitive way a user describes what
// they want. Its answers drive BOTH the matching intent and the CV draft, so we
// persist them (intent_answers) and can re-populate the form. Every field is
// optional; the assembler below tolerates a sparse questionnaire.
export const matchAnswersSchema = z.object({
  // Seeker: the role they want. Employer: the role they're hiring for.
  role: z.string().trim().max(120).optional(),
  // Free-text place(s): "Amsterdam", "Dubai / GCC", "remote in KSA".
  locations: z.string().trim().max(120).optional(),
  locationModes: z.array(z.enum(LOCATION_MODES)).max(LOCATION_MODES.length).default([]),
  seniority: z.array(z.enum(EXPERIENCE_LEVELS)).max(EXPERIENCE_LEVELS.length).default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  // What matters / work style ("collaborative team, strong communication").
  priorities: z.string().trim().max(300).optional(),
  // CV-oriented: notable achievements / highlights, in their own words.
  achievements: z.string().trim().max(600).optional(),
  salaryMin: z.number().int().positive().max(100_000_000).optional().nullable(),
});
export type MatchAnswers = z.infer<typeof matchAnswersSchema>;

const SENIORITY_LABELS: Record<string, string> = {
  entry: "Entry-level", mid: "Mid-level", senior: "Senior", executive: "Executive",
};
const MODE_LABELS: Record<string, string> = {
  on_site: "on-site", remote: "remote", hybrid: "hybrid",
};

/**
 * The seniority a job title states, when it states one. Used to pre-select the
 * companion's "What level?" from the seeker's own title, so a CHRO is not left
 * to pick "Senior" and come out as a "Senior HR manager".
 */
export function inferSeniority(title: string | null | undefined): (typeof EXPERIENCE_LEVELS)[number] | undefined {
  const t = ` ${(title ?? "").toLowerCase().replace(/[^a-z]+/g, " ")} `;
  if (!t.trim()) return undefined;
  if (/ (c[a-z]?o|chro|chief|head|director|vp|svp|evp|vice president|president|founder|general manager|gm|md) /.test(t)) return "executive";
  if (/ (senior|sr|lead|principal|manager|supervisor) /.test(t)) return "senior";
  if (/ (junior|jr|assistant|intern|trainee|graduate|entry) /.test(t)) return "entry";
  return undefined;
}

/** True when the role already says its level, so the level is not said twice ("Senior Senior Designer", "Senior CHRO"). */
function roleStatesLevel(role: string): boolean {
  return inferSeniority(role) !== undefined;
}

// Turn questionnaire answers into a natural-language description the parser
// (Claude) reads to produce structured intent + an embedding. Keeping this in
// shared means the app assembles it exactly the way the function expects.
export function answersToIntentText(a: MatchAnswers, audience: MatchAudience): string {
  const seniority = a.role && roleStatesLevel(a.role)
    ? ""
    : (a.seniority ?? []).map((s) => SENIORITY_LABELS[s] ?? s).join(" / ");
  const modes = (a.locationModes ?? []).map((m) => MODE_LABELS[m] ?? m).join(" or ");
  const skills = (a.skills ?? []).join(", ");
  const parts: string[] = [];

  if (audience === "seeker") {
    parts.push(`${[seniority, a.role].filter(Boolean).join(" ") || "Professional"} seeking roles`);
  } else {
    parts.push(`Hiring ${[seniority, a.role].filter(Boolean).join(" ") || "a candidate"}`);
  }
  if (a.locations) parts.push(`in ${a.locations}`);
  if (modes) parts.push(`(${modes})`);
  const sentence = parts.join(" ") + ".";

  const extra: string[] = [];
  if (skills) extra.push(`Key skills: ${skills}.`);
  if (a.priorities) extra.push(`Priorities: ${a.priorities}.`);
  if (a.achievements) extra.push(`Notable experience: ${a.achievements}.`);
  if (a.salaryMin) extra.push(`Target salary from ${a.salaryMin}.`);
  return [sentence, ...extra].join(" ");
}
