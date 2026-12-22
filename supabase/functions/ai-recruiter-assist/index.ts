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
import { untrusted, guardJobDraft, criteriaWarning, scrubDeep } from "../_shared/ai-guard.ts";
import {
  candidateContext, clamp, HOUSE_STYLE, JD_SCHEMA, JD_SYSTEM, jobContext, OFFER_SCHEMA, OFFER_SYSTEM,
  QUESTIONS_SCHEMA, QUESTIONS_SYSTEM, SUMMARY_SCHEMA, SUMMARY_SYSTEM,
} from "../_shared/recruiter-prompts.ts";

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
    let employerInput = "";

    if (action === "job_description") {
      const { title, seniority, location, employment_type, notes } = body ?? {};
      if (!title) return jsonResponse({ error: "A job title is required." }, 400);
      schema = JD_SCHEMA;
      system = JD_SYSTEM;
      content = untrusted("employer_brief", [
        `Job title: ${title}`,
        seniority && `Seniority: ${seniority}`,
        location && `Location: ${location}`,
        employment_type && `Employment type: ${employment_type}`,
        notes && `Extra context from the employer: ${notes}`,
      ].filter(Boolean).join("\n"));
      employerInput = [title, seniority, location, employment_type, notes].filter(Boolean).join("\n");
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
        system = SUMMARY_SYSTEM;
        content = `JOB\n${untrusted("job", jobContext(job))}\n\nCANDIDATE\n${untrusted("candidate_profile", candidate)}` +
          (app.cover_letter ? `\n\nCOVER LETTER\n${untrusted("cover_letter", app.cover_letter)}` : "");
      } else {
        schema = QUESTIONS_SCHEMA;
        system = QUESTIONS_SYSTEM;
        content = `JOB\n${untrusted("job", jobContext(job))}\n\nCANDIDATE\n${untrusted("candidate_profile", candidate)}`;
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
      system = OFFER_SYSTEM;
      content = [
        `Candidate: ${seeker?.full_name ?? "[CANDIDATE NAME]"}`,
        `Company: ${employer?.company_name ?? "[COMPANY NAME]"}`,
        `Role: ${job?.title ?? "[ROLE]"}`,
        salary ? `Salary: ${salary}${currency ? ` ${currency}` : ""}` : "Salary: [NOT PROVIDED]",
        start_date ? `Start date: ${start_date}` : "Start date: [NOT PROVIDED]",
        notes && `Additional terms (from the employer):\n${untrusted("employer_terms", notes)}`,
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

    // B5: a job draft keeps only the protected criteria the employer wrote
    // (with a warning); anything the AI added itself is removed. Other drafts
    // lose any instruction-like text that slipped through from a CV.
    let result = clamp(action, JSON.parse(text));
    let warning: string | null = null;
    if (action === "job_description") {
      const guarded = guardJobDraft(result, employerInput);
      result = guarded.draft;
      if (guarded.added.length) console.warn("ai-recruiter-assist: removed AI-added criteria", guarded.added);
      warning = criteriaWarning(guarded.employerSet);
    } else {
      result = scrubDeep(result);
    }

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

    return jsonResponse({ action, result, ...(warning ? { warning } : {}) });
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
