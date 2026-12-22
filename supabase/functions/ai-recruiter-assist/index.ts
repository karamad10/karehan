// AI Recruiter Assistant (docs/specs/employer-mobile-app.md, Section 4).
//
//   { action: "job_description", ... }    → drafts a job post from a few fields
//   { action: "candidate_summary", ... }  → briefs the employer on one applicant
//   { action: "interview_questions", ... }→ questions tailored to job + candidate
//   { action: "offer_letter", ... }       → an offer letter draft
//
// Every action returns a DRAFT for the employer to review and edit — nothing
// here writes to a job, an application, or a message.
//
// Credits are charged BEFORE generation, through the caller's own JWT, so
// `consume_credit()` sees the right organization and refuses when the caller's
// role lacks `ai.use`. Charging after generation would let a caller with no
// balance still get the output.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { adminClient, userClient, userIdFromRequest } from "../_shared/supabase.ts";
import { currentOrg } from "../_shared/org.ts";
import { callClaude, TEXT_MODEL } from "../_shared/ai.ts";
import { withOps } from "../_shared/ops.ts";

// Must match packages/shared/src/credits.ts AI_FEATURE_COST. The client shows
// these before confirming; this is the copy that is actually charged.
// Only the actions this function actually handles. `candidate_ranking` is
// deliberately absent: it is the existing TalentAI matching pipeline
// (ai-run-match), not a generator here. Listing it would debit 5 credits and
// then fall through to "Unsupported action" — charging for nothing.
const COST: Record<string, number> = {
  job_description: 2,
  candidate_summary: 1,
  interview_questions: 2,
  offer_letter: 3,
};

const JD_SCHEMA = {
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
const SUMMARY_SCHEMA = {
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

const QUESTIONS_SCHEMA = {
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

const OFFER_SCHEMA = {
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
function candidateContext(p: any, exp: any[], edu: any[], skills: string[]): string {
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
const HOUSE_STYLE = `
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
function clamp(action: string, result: any): any {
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

function jobContext(j: any): string {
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

Deno.serve(withOps("ai-recruiter-assist", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  // What was charged, so the catch below can hand it back.
  let charged: { userId: string; amount: number; at: string } | null = null;

  try {
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!anthropicKey) return jsonResponse({ error: "AI is not configured." }, 503);

    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "Not authenticated." }, 401);
    const limited = await rateLimit("ai-recruiter-assist", userId, LIMITS.aiDraft);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action ?? "");
    if (!(action in COST)) return jsonResponse({ error: "Unknown action." }, 400);

    // Charge first, as the caller. A failure here is authoritative: it means
    // either an empty balance or a role without `ai.use`.
    const asUser = userClient(req);
    const { error: creditError } = await asUser.rpc("consume_credit", {
      p_credit_type: "ai",
      p_amount: COST[action],
    });
    if (creditError) {
      const insufficient = /insufficient/i.test(creditError.message);
      return jsonResponse(
        { error: creditError.message, code: insufficient ? "insufficient_credits" : "not_allowed" },
        insufficient ? 402 : 403,
      );
    }
    charged = { userId, amount: COST[action], at: new Date().toISOString() };

    const db = adminClient();

    // Load only what this action needs. RLS is bypassed by the admin client, so
    // every read below is explicitly constrained to rows the caller may see —
    // job ownership is re-checked via can_access_job before anything is read.
    // Read the job as the caller: RLS already answers "may this person see it",
    // including the hiring-manager narrowing to assigned jobs only.
    async function requireJob(jobId: string) {
      const { data } = await asUser.from("jobs").select("*").eq("id", jobId).maybeSingle();
      return data;
    }

    let schema: Record<string, unknown>;
    let system: string;
    let content: string;
    let maxTokens = 1200;

    if (action === "job_description") {
      const { title, seniority, location, employment_type, notes } = body ?? {};
      if (!title) return jsonResponse({ error: "A job title is required." }, 400);
      schema = JD_SCHEMA;
      system =
        "You write job postings for a GCC recruitment platform. Be concrete and specific; " +
        "avoid clichés like 'rockstar' or 'fast-paced environment'. Never invent salary, " +
        "benefits, or company facts that were not provided. Write in plain, direct English.";
      content = [
        `Job title: ${title}`,
        seniority && `Seniority: ${seniority}`,
        location && `Location: ${location}`,
        employment_type && `Employment type: ${employment_type}`,
        notes && `Extra context from the employer: ${notes}`,
      ].filter(Boolean).join("\n");
    } else if (action === "candidate_summary" || action === "interview_questions") {
      const applicationId = String(body?.application_id ?? "");
      if (!applicationId) return jsonResponse({ error: "An application id is required." }, 400);

      // Read the application through the caller's own client so RLS decides
      // whether they may see it at all (hiring managers only see assigned jobs).
      const { data: app } = await asUser
        .from("applications")
        .select("id, job_id, seeker_id, cover_letter")
        .eq("id", applicationId)
        .maybeSingle();
      if (!app) return jsonResponse({ error: "Application not found." }, 404);

      const job = await requireJob(app.job_id);
      const [{ data: prof }, { data: exp }, { data: edu }, { data: skillRows }] = await Promise.all([
        db.from("job_seeker_profiles").select("*").eq("profile_id", app.seeker_id).maybeSingle(),
        db.from("work_experience").select("*").eq("profile_id", app.seeker_id).limit(6),
        db.from("education").select("*").eq("profile_id", app.seeker_id).limit(4),
        db.from("job_seeker_skills").select("skills(name)").eq("profile_id", app.seeker_id).limit(30),
      ]);
      const skills = (skillRows ?? []).map((r: any) => r.skills?.name).filter(Boolean);
      const candidate = candidateContext(prof, exp ?? [], edu ?? [], skills);

      if (action === "candidate_summary") {
        schema = SUMMARY_SCHEMA;
        maxTokens = 500;
        system =
          "You brief a hiring manager on one candidate. Ground every claim in the supplied " +
          "profile — if something is not stated, say it is not stated rather than assuming. " +
          "Never infer or comment on age, gender, nationality, religion, or marital status, " +
          "and never use them as evidence of fit.";
        content = `JOB\n${jobContext(job)}\n\nCANDIDATE\n${candidate}` +
          (app.cover_letter ? `\n\nCOVER LETTER\n${app.cover_letter}` : "");
      } else {
        schema = QUESTIONS_SCHEMA;
        system =
          "You prepare interview questions. Base them on the specific gaps and claims in this " +
          "candidate's profile against this job. Questions must be job-related and lawful: " +
          "never ask about age, marital or family status, nationality, religion, health, or " +
          "pregnancy. Prefer questions that ask for concrete past examples.";
        content = `JOB\n${jobContext(job)}\n\nCANDIDATE\n${candidate}`;
      }
    } else if (action === "offer_letter") {
      const applicationId = String(body?.application_id ?? "");
      const { salary, currency, start_date, notes } = body ?? {};
      if (!applicationId) return jsonResponse({ error: "An application id is required." }, 400);

      const { data: app } = await asUser
        .from("applications")
        .select("id, job_id, seeker_id")
        .eq("id", applicationId)
        .maybeSingle();
      if (!app) return jsonResponse({ error: "Application not found." }, 404);

      const job = await requireJob(app.job_id);
      const [{ data: seeker }, { data: employer }] = await Promise.all([
        db.from("profiles").select("full_name").eq("id", app.seeker_id).maybeSingle(),
        db.from("employer_profiles").select("company_name").eq("profile_id", job?.employer_id).maybeSingle(),
      ]);

      schema = OFFER_SCHEMA;
      system =
        "You draft employment offer letters. Use ONLY the terms supplied — never invent " +
        "salary, benefits, notice periods, or start dates. Where a term is missing, leave a " +
        "clearly marked [PLACEHOLDER] for the employer to fill in. Keep it warm but formal. " +
        "Add no legal clauses beyond the supplied terms; this is a draft for the employer's " +
        "own legal review.";
      content = [
        `Candidate: ${seeker?.full_name ?? "[CANDIDATE NAME]"}`,
        `Company: ${employer?.company_name ?? "[COMPANY NAME]"}`,
        `Role: ${job?.title ?? "[ROLE]"}`,
        salary ? `Salary: ${salary}${currency ? ` ${currency}` : ""}` : "Salary: [NOT PROVIDED]",
        start_date ? `Start date: ${start_date}` : "Start date: [NOT PROVIDED]",
        notes && `Additional terms: ${notes}`,
      ].filter(Boolean).join("\n");
    } else {
      return jsonResponse({ error: "Unsupported action." }, 400);
    }

    const text = await callClaude({
      apiKey: anthropicKey,
      model: TEXT_MODEL,
      system: `${system}\n${HOUSE_STYLE}`,
      content,
      maxTokens,
      effort: "medium",
      schema,
    });

    const result = clamp(action, JSON.parse(text));

    // Keep it. A draft that vanishes when the employer opens the CV and comes
    // back is one they have to buy twice, and one their colleagues never see.
    // Written with the service role because the employer must not be able to
    // author a draft without the credit having been charged above.
    const subjectId = String(body?.application_id ?? body?.job_id ?? "");
    if (subjectId) {
      const org = await currentOrg(db, userId);
      if (org) {
        await db.from("ai_assist_outputs").upsert(
          {
            organization_id: org.orgId,
            subject_id: subjectId,
            feature: action,
            result,
            created_by: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "organization_id,subject_id,feature" },
        );
      }
    }

    return jsonResponse({ action, result });
  } catch (e) {
    // The credit was charged before generation, and generation just failed. A
    // failure on our side must not cost the customer anything, so give it back
    // rather than reporting `credit_spent: true` and leaving them short — which
    // is what happened every time the rejected `maxItems` schema 400'd.
    //
    // `grant_credits` is keyed on `reference`, so a retried request refunds once.
    let refunded = false;
    try {
      if (charged) {
        const db = adminClient();
        const org = await currentOrg(db, charged.userId);
        if (org) {
          const { data } = await db.rpc("grant_credits", {
            p_employer: org.orgId,
            p_credit_type: "ai",
            p_amount: charged.amount,
            p_reference: `refund:${charged.userId}:${charged.at}`,
          });
          refunded = data !== false;
        }
      }
    } catch {
      // A failed refund must not mask the original failure.
    }

    return jsonResponse(
      {
        error: refunded
          ? `${(e as Error).message ?? "Generation failed."} Your credits have been refunded.`
          : (e as Error).message ?? "Generation failed.",
        credit_spent: !refunded,
      },
      500,
    );
  }
}));
