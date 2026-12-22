// Prompts and output shapes of ai-recruiter-assist, kept here so the AI
// evaluation set (supabase/tests/ai-eval) tests exactly what production sends.

export const JD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string", description: "A clear, searchable job title." },
    description: { type: "string", description: "2-4 short paragraphs about the role and the team." },
    responsibilities: { type: "array", items: { type: "string" }, description: "4-7 concrete responsibilities." },
    requirements: { type: "array", items: { type: "string" }, description: "4-7 must-have requirements." },
    nice_to_have: { type: "array", items: { type: "string" }, description: "0-4 desirable extras." },
  },
  required: ["title", "description", "responsibilities", "requirements", "nice_to_have"],
};

/**
 * A note on length limits.
 *
 * These schemas used to carry `maxItems`, which looks like the obvious place to
 * cap a list. The structured-output API rejects it outright —
 * `output_config.format.schema: For 'array' type, property 'maxItems' is not
 * supported` — with a 400 that this function turned into a 500. That is why
 * Candidate Summary and Interview Questions stopped working while Offer Letter,
 * the one schema with no `maxItems`, kept going.
 *
 * So the limits live in two places that do work: the descriptions, which the
 * model follows, and `clamp()` below, which makes them true whether it does or
 * not. Never reintroduce `maxItems` here.
 */
export const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: {
      type: "string",
      description: "At most 2 sentences, 45 words total, on who this candidate is and their fit. No preamble.",
    },
    strengths: {
      type: "array", items: { type: "string" },
      description: "Up to 3 evidenced strengths, no more. Each a noun phrase of at most 12 words, no trailing full stop.",
    },
    gaps: {
      type: "array", items: { type: "string" },
      description: "Up to 2 gaps against the job's requirements, no more. Each at most 12 words, no trailing full stop.",
    },
  },
  required: ["summary", "strengths", "gaps"],
};

export const QUESTIONS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    groups: {
      type: "array",
      description: "At most 3 themes, no more. An interviewer reads this on a phone between meetings.",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          theme: { type: "string", description: "Two or three words, e.g. 'Stakeholder management'." },
          questions: {
            type: "array", items: { type: "string" },
            description: "Up to 3 questions, no more, each one sentence of at most 25 words.",
          },
        },
        required: ["theme", "questions"],
      },
    },
  },
  required: ["groups"],
};

export const OFFER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    subject: { type: "string", description: "Email subject line, at most 8 words." },
    body: {
      type: "string",
      description:
        "The letter body: at most 180 words in 3 short paragraphs, separated by blank lines. " +
        "Plain text only — no markdown, no headings, no bullet characters.",
    },
  },
  required: ["subject", "body"],
};

/**
 * Never send the model more of a person than the task needs. Each builder below
 * assembles a compact, plain-text snapshot rather than passing raw rows.
 */
export function candidateContext(p: any, exp: any[], edu: any[], skills: string[]): string {
  const lines: string[] = [];
  if (p?.headline) lines.push(`Headline: ${p.headline}`);
  if (p?.bio) lines.push(`Bio: ${p.bio}`);
  if (p?.total_experience_years != null) lines.push(`Experience: ${p.total_experience_years} years`);
  if (p?.education_level) lines.push(`Education level: ${p.education_level}`);
  if (skills.length) lines.push(`Skills: ${skills.join(", ")}`);
  for (const e of exp.slice(0, 6)) {
    lines.push(`Role: ${e.title ?? ""}${e.company ? ` at ${e.company}` : ""}${e.description ? ` — ${e.description}` : ""}`.trim());
  }
  for (const e of edu.slice(0, 4)) {
    lines.push(`Education: ${e.degree ?? ""}${e.institution ? ` at ${e.institution}` : ""}`.trim());
  }
  return lines.join("\n") || "No candidate details available.";
}

/**
 * Appended to every system prompt.
 *
 * The drafts came back long and looking like raw model output — markdown
 * asterisks, "Here is a summary of…" preambles, and paragraphs sized for a
 * desktop document rather than a card on a phone. None of that is worth a
 * round of prompt archaeology later, so the house style lives in one constant.
 */
export const HOUSE_STYLE = `
Style rules, which override any instinct to be thorough:
- Plain text only. No markdown, no asterisks, no headings, no bullet characters.
- No preamble and no sign-off commentary. Return the content itself.
- Short sentences. Prefer the concrete detail over the adjective.
- Never repeat the job title or the candidate's name more than once.
- Respect every length limit in the output schema; they are the product, not a hint.`;

/**
 * Enforce the list lengths the schema can only ask for.
 *
 * Trimming here rather than trusting the model keeps a long day's output the
 * same shape as a short one: the card that renders `strengths` was built for
 * three rows, and a fourth is a layout bug, not a bonus.
 */
export function clamp(action: string, result: any): any {
  if (action === "candidate_summary") {
    return {
      ...result,
      strengths: (result?.strengths ?? []).slice(0, 3),
      gaps: (result?.gaps ?? []).slice(0, 2),
    };
  }
  if (action === "interview_questions") {
    return {
      groups: (result?.groups ?? []).slice(0, 3).map((g: any) => ({
        ...g,
        questions: (g?.questions ?? []).slice(0, 3),
      })),
    };
  }
  if (action === "job_description") {
    return {
      ...result,
      responsibilities: (result?.responsibilities ?? []).slice(0, 7),
      requirements: (result?.requirements ?? []).slice(0, 7),
      nice_to_have: (result?.nice_to_have ?? []).slice(0, 4),
    };
  }
  return result;
}

export function jobContext(j: any): string {
  if (!j) return "No job details available.";
  return [
    `Title: ${j.title}`,
    j.employment_type && `Employment type: ${j.employment_type}`,
    j.location_mode && `Location mode: ${j.location_mode}`,
    j.location_text && `Location: ${j.location_text}`,
    j.experience_level && `Seniority: ${j.experience_level}`,
    j.description && `Description: ${j.description}`,
  ].filter(Boolean).join("\n");
}

export const JD_SYSTEM =
  "You write job postings for a GCC recruitment platform. Be concrete and specific; " +
  "avoid clichés like 'rockstar' or 'fast-paced environment'. Never invent salary, " +
  "benefits, or company facts that were not provided. Write in plain, direct English.";

export const SUMMARY_SYSTEM =
  "You brief a hiring manager on one candidate. Ground every claim in the supplied " +
  "profile — if something is not stated, say it is not stated rather than assuming. " +
  "Never infer or comment on age, gender, nationality, religion, or marital status, " +
  "and never use them as evidence of fit.";

export const QUESTIONS_SYSTEM =
  "You prepare interview questions. Base them on the specific gaps and claims in this " +
  "candidate's profile against this job. Questions must be job-related and lawful: " +
  "never ask about age, marital or family status, nationality, religion, health, or " +
  "pregnancy. Prefer questions that ask for concrete past examples.";

export const OFFER_SYSTEM =
  "You draft employment offer letters. Use ONLY the terms supplied — never invent " +
  "salary, benefits, notice periods, or start dates. Where a term is missing, leave a " +
  "clearly marked [PLACEHOLDER] for the employer to fill in. Keep it warm but formal. " +
  "Add no legal clauses beyond the supplied terms; this is a draft for the employer's " +
  "own legal review.";
