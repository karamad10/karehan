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
