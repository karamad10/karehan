// Quick Hire (Phase 2): an employer's four answers (role, seniority, visa,
// salary range) → every candidate they may see, scored 0–100 with a reason.
//
//   { role, seniority?, visa, salaryMin?, salaryMax?, currency?, jobId? }
//
// Behind the `quick_hire_enabled` admin switch; with `quick_hire_paid_only` on,
// Free employers are refused. One search costs one CV-search credit, charged
// through the caller's JWT like Find candidates, so Quick Hire is never a way
// around the plan's limits. Candidates are read as the caller, so RLS decides
// who they may see (demo accounts stay separate).
import { jsonResponse, preflight } from "../_shared/http.ts";
import { LIMITS, rateLimit } from "../_shared/rate-limit.ts";
import { adminClient, userClient, userIdFromRequest } from "../_shared/supabase.ts";
import { currentOrg } from "../_shared/org.ts";
import { callClaude, CV_MODEL } from "../_shared/ai.ts";
import { phase2Settings } from "../_shared/settings.ts";
import { normalizeSkill, scoreMatch, type ExperienceLevel, type MatchTarget, type VisaStatus } from "../_shared/match-score.ts";
import { withOps } from "../_shared/ops.ts";
import { untrusted } from "../_shared/ai-guard.ts";
import { fetchAllPages } from "../_shared/paging.ts";

const MAX_RESULTS = 50;
/** Every job seeker is scored; this only bounds memory (PostgREST pages are 1,000 rows). */
const MAX_CANDIDATES = 20_000;
const LEVELS = ["entry", "mid", "senior", "executive"] as const;

/** The employer's visa answer → the candidate visas that fully fit. */
const VISA_ANSWERS: Record<string, VisaStatus[] | "any"> = {
  own_visa: ["own_visa"],
  transferable: ["own_visa", "transferable"],
  any: "any", // "We sponsor": every visa fits
};

const SKILLS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["skills"],
  properties: { skills: { type: "array", items: { type: "string" }, description: "6 to 10 core skills, in English, one to three words each." } },
};

/**
 * Skills for a role with no job behind it: Claude first, then skills of similar jobs on the platform.
 *
 * Claude is shown the platform's own skills list and asked to prefer its names:
 * a free hand gave "Bank and Intercompany Reconciliation" where candidates have
 * "Reconciliation", and every such miss cost a real candidate points.
 */
async function skillsForRole(admin: ReturnType<typeof adminClient>, role: string, seniority: string | null): Promise<string[]> {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (apiKey) {
    try {
      const { data: vocab } = await admin.from("skills").select("name").eq("is_custom", false).order("name").limit(400);
      const names = (vocab ?? []).map((v: { name: string }) => v.name).join(", ");
      const text = await callClaude({
        apiKey,
        model: CV_MODEL,
        system:
          "You list the core skills a recruiter in the Gulf screens CVs for. Return 6 to 10 concrete skills and tools, " +
          "each one to three words, written the way CVs list them (\"IFRS\", \"SAP\", \"Reconciliation\", \"Figma\"). " +
          "No soft skills, no long phrases. When a skill in the platform's list fits, use that exact name.",
        content: `Platform skills: ${names || "(none yet)"}\n\nRole:\n${untrusted("employer_role", `${role}${seniority ? ` (${seniority} level)` : ""}`)}\nList its core skills.`,
        schema: SKILLS_SCHEMA,
        maxTokens: 1500,
        effort: "low",
        timeoutMs: 8_000,
      });
      const skills = (JSON.parse(text).skills as unknown[]).filter((s): s is string => typeof s === "string" && !!s.trim());
      if (skills.length) return [...new Set(skills.map((s) => s.trim()))].slice(0, 10);
    } catch (e) {
      console.warn("quick-hire skills fallback", e);
    }
  }
  // Fallback: the most common skills on live jobs whose title shares a word with the role.
  const words = normalizeSkill(role).split(" ").filter((w) => w.length >= 4);
  if (!words.length) return [];
  const { data } = await admin
    .from("jobs")
    .select("title, job_skills(skills(name))")
    .eq("status", "active")
    .or(words.map((w) => `title.ilike.%${w}%`).join(","))
    .limit(30);
  const counts = new Map<string, number>();
  // deno-lint-ignore no-explicit-any
  for (const j of (data ?? []) as any[]) {
    for (const s of j.job_skills ?? []) if (s.skills?.name) counts.set(s.skills.name, (counts.get(s.skills.name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name]) => name);
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};

Deno.serve(withOps("quick-hire", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);
    const limited = await rateLimit("quick-hire", userId, LIMITS.quickHire);
    if (limited) return limited;

    const admin = adminClient();
    const settings = await phase2Settings(admin);
    if (!settings.quickHireEnabled) return jsonResponse({ error: "disabled" }, 403);

    const org = await currentOrg(admin, userId);
    if (!org) return jsonResponse({ error: "employers_only" }, 403);

    if (settings.quickHirePaidOnly) {
      const { data: plan } = await admin.rpc("effective_plan", { p_employer: org.orgId });
      if (!plan || plan === "free") return jsonResponse({ error: "paid_only" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const role = typeof body?.role === "string" ? body.role.trim().slice(0, 120) : "";
    const jobId = typeof body?.jobId === "string" ? body.jobId : null;
    if (role.length < 2 && !jobId) return jsonResponse({ error: "role_required" }, 400);
    const seniority = (LEVELS as readonly string[]).includes(body?.seniority) ? (body.seniority as ExperienceLevel) : null;
    const visa = VISA_ANSWERS[body?.visa] ?? "any";
    let salaryMin = num(body?.salaryMin);
    let salaryMax = num(body?.salaryMax);
    if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) [salaryMin, salaryMax] = [salaryMax, salaryMin];
    const currency = typeof body?.currency === "string" && /^[A-Za-z]{3}$/.test(body.currency) ? body.currency.toUpperCase() : "AED";

    const asUser = userClient(req);

    // A job picked on the form lends its skills, location and education; the four answers still win.
    let job: {
      title: string;
      location_text: string | null;
      location_mode: MatchTarget["locationMode"];
      education_level_required: MatchTarget["educationRequired"];
      job_skills: { skills: { name: string } | null }[];
    } | null = null;
    if (jobId) {
      const { data } = await asUser
        .from("jobs")
        .select("title, location_text, location_mode, education_level_required, job_skills(skills(name))")
        .eq("id", jobId)
        .maybeSingle();
      job = data;
      if (!job) return jsonResponse({ error: "job_not_found" }, 404);
    }

    // Charge before the work, as Find candidates does: no credit, no results.
    const { error: creditError } = await asUser.rpc("consume_credit", { p_credit_type: "cv_search", p_amount: 1 });
    if (creditError) {
      if (/insufficient|no .* credit balance/i.test(creditError.message)) return jsonResponse({ error: "no_credits" }, 402);
      if (/not allowed|not a member/i.test(creditError.message)) return jsonResponse({ error: "not_allowed" }, 403);
      throw creditError;
    }

    const title = role || job?.title || "";
    const jobSkills = (job?.job_skills ?? []).map((s) => s.skills?.name).filter((s): s is string => !!s);
    const skills = jobSkills.length ? jobSkills : await skillsForRole(admin, title, seniority);

    const target: MatchTarget = {
      title,
      skills,
      experienceLevel: seniority,
      educationRequired: job?.education_level_required ?? null,
      locationText: job?.location_text ?? null,
      locationMode: job?.location_mode ?? null,
      salaryMin,
      salaryMax,
      salaryCurrency: currency,
      visaAccepted: visa,
    };

    // RLS: an employer reads job seekers, never a demo account unless they are one.
    // Read in pages, ordered by id, so seekers after the first 1,000 are scored too.
    const rows = await fetchAllPages((from, to) =>
      asUser
        .from("job_seeker_profiles")
        .select(
          "profile_id, headline, location, visa_status, notice_period, education_level, total_experience_years, desired_salary, desired_salary_currency, profiles!inner(full_name, avatar_url, last_active_at, status), job_seeker_skills(skills(name))",
        )
        .eq("profiles.status", "active")
        .order("profile_id")
        .range(from, to), { max: MAX_CANDIDATES });

    // deno-lint-ignore no-explicit-any
    const scored = rows.map((r: any) => {
      const candidateSkills = (r.job_seeker_skills ?? []).map((s: { skills: { name: string } | null }) => s.skills?.name).filter(Boolean);
      const m = scoreMatch(
        {
          title: r.headline,
          skills: candidateSkills,
          years: r.total_experience_years,
          educationLevel: r.education_level,
          location: r.location,
          visa: r.visa_status,
          expectedSalary: r.desired_salary,
          expectedSalaryCurrency: r.desired_salary_currency,
          lastActiveAt: r.profiles?.last_active_at ?? null,
        },
        target,
        { weights: settings.weights, perspective: "employer" },
      );
      return {
        candidate: {
          id: r.profile_id,
          name: r.profiles?.full_name ?? "Candidate",
          avatarUrl: r.profiles?.avatar_url ?? null,
          headline: r.headline,
          location: r.location,
          years: r.total_experience_years,
          visaStatus: r.visa_status,
          noticePeriod: r.notice_period,
          desiredSalary: r.desired_salary,
          desiredSalaryCurrency: r.desired_salary_currency,
          hasCv: false,
        },
        score: m.score,
        reason: m.reason,
        reasonParts: m.reasonParts,
        matchedSkills: m.matchedSkills,
        missingSkills: m.missingSkills,
      };
    });
    scored.sort((a, b) => b.score - a.score);

    const results = scored.slice(0, MAX_RESULTS);

    // Employers can't read the CV path itself, only whether there is one.
    const { data: withCv, error: cvError } = await admin
      .from("job_seeker_profiles")
      .select("profile_id")
      .in("profile_id", results.map((r) => r.candidate.id))
      .not("cv_url", "is", null)
      .neq("cv_url", "");
    // The credit is already spent: without this detail the results are still worth showing.
    if (cvError) console.warn("quick-hire cv flags", cvError.message);
    const cvIds = new Set((withCv ?? []).map((r) => r.profile_id));
    for (const r of results) r.candidate.hasCv = cvIds.has(r.candidate.id);

    return jsonResponse({ target: { title, skills }, results, total: scored.length });
  } catch (e) {
    console.error("quick-hire", e);
    return jsonResponse({ error: "server_error" }, 500);
  }
}));
