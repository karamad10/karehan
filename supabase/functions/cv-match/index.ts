// CV Match (Phase 2): a job seeker's CV → every live job they can see, scored
// 0–100 with a reason line.
//
//   { action: "extract", consent?: true } → read the CV on the profile with
//       Claude, merge what it found with the profile, rank the jobs
//   { action: "rank", profile }           → re-rank with details the seeker
//       corrected on the results screen; no AI call
//
// Behind the `cv_match_enabled` admin switch, refused while it is off. The
// first read needs the seeker's consent (job_seeker_profiles.ai_cv_consent_at).
// Jobs are read with the caller's own JWT, so RLS decides what they may see
// (demo accounts stay separate). If the AI fails, the profile's own details
// are used and the response says so.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, CV_MODEL } from "../_shared/ai.ts";
import { phase2Settings } from "../_shared/settings.ts";
import { cvContent, UnsupportedFormat } from "../_shared/cv-read.ts";
import {
  RELEVANT_MIN,
  scoreMatch,
  type EducationLevel,
  type ExperienceLevel,
  type MatchCandidate,
  type MatchTarget,
  type MatchWeights,
  type VisaStatus,
} from "../_shared/match-score.ts";
import { withOps } from "../_shared/ops.ts";
import { verifyUpload } from "../_shared/upload-verdict.ts";
import { scrubDeep } from "../_shared/ai-guard.ts";

/** CV reads per seeker per 24 hours. A re-rank costs nothing and is not counted. */
const DAILY_READS = 10;
const MAX_RESULTS = 50;
const MAX_JOBS = 500;

const LEVELS = ["entry", "mid", "senior", "executive"] as const;
const EDUCATION = ["high_school", "diploma", "bachelors", "masters", "phd"] as const;
const VISAS = ["own_visa", "needs_sponsorship", "transferable", "visit_visa"] as const;
const NOTICE = ["immediate", "15_days", "1_month", "2_months", "3_months"] as const;

/** What CV Match knows about the seeker: read from the CV, then corrected by them. */
export type CvProfile = {
  headline: string | null;
  seniority: ExperienceLevel | null;
  totalExperienceYears: number | null;
  skills: string[];
  certifications: string[];
  educationLevel: EducationLevel | null;
  fieldOfStudy: string | null;
  city: string | null;
  countryCode: string | null;
  languages: string[];
  visaStatus: VisaStatus | null;
  noticePeriod: (typeof NOTICE)[number] | null;
  expectedSalary: number | null;
  expectedSalaryCurrency: string | null;
  summary: string;
};

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });

const EXTRACT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "isCv", "headline", "seniority", "totalExperienceYears", "skills", "certifications", "educationLevel",
    "fieldOfStudy", "city", "countryCode", "languages", "visaStatus", "noticePeriod", "expectedSalary",
    "expectedSalaryCurrency", "summary",
  ],
  properties: {
    isCv: { type: "boolean", description: "False when the document is not a CV or résumé." },
    headline: nullable({ type: "string", description: "Current or most recent job title, in English." }),
    seniority: nullable({ type: "string", enum: [...LEVELS] }),
    totalExperienceYears: nullable({ type: "number", description: "Professional experience in whole years." }),
    skills: { type: "array", items: { type: "string" }, description: "Up to 25 concrete skills and tools, in English, short names." },
    certifications: { type: "array", items: { type: "string" }, description: "Certificates and professional licences (e.g. DHA, PMP)." },
    educationLevel: nullable({ type: "string", enum: [...EDUCATION] }),
    fieldOfStudy: nullable({ type: "string" }),
    city: nullable({ type: "string", description: "City the person lives in now, in English." }),
    countryCode: nullable({ type: "string", description: "ISO 3166-1 alpha-2 code of that country." }),
    languages: { type: "array", items: { type: "string" } },
    visaStatus: nullable({ type: "string", enum: [...VISAS] }),
    noticePeriod: nullable({ type: "string", enum: [...NOTICE] }),
    expectedSalary: nullable({ type: "number", description: "Expected salary per MONTH, only if the CV states one." }),
    expectedSalaryCurrency: nullable({ type: "string", description: "ISO currency code, e.g. AED." }),
    summary: { type: "string", description: "One or two sentences on who this person is professionally, in English." },
  },
};

const SYSTEM = `You read CVs for TalentSouq, a recruitment app in the Gulf.
Extract only what the CV states. Never guess: a field the CV does not state is null (or an empty list).
Write titles, skills, cities and the summary in English, even when the CV is in Arabic; keep names of companies as written.
Skills: concrete skills and tools as commonly written ("Figma", "Financial Reporting", "AutoCAD"), most important first, at most 25.
totalExperienceYears: add up the professional roles' dates, rounded down; null when there are no dates.
seniority: from the years and the titles (entry 0–2 years, mid 2–5, senior 5–10, executive 10+ or C-level).
visaStatus, noticePeriod and expectedSalary: only when the CV says so explicitly. Convert a yearly salary to monthly.
If the document is not a CV or résumé, set isCv to false and leave the rest empty.`;

// ── profile ↔ match candidate ───────────────────────────────────────────────

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null;
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const str = (v: unknown, max = 160): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
const list = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x, 80)).filter((x): x is string => !!x))].slice(0, max) : [];

/** Any input (the model's JSON, or the app's corrected details) as a clean CvProfile. */
function cleanProfile(raw: Record<string, unknown>): CvProfile {
  return {
    headline: str(raw.headline),
    seniority: oneOf(LEVELS, raw.seniority),
    totalExperienceYears: num(raw.totalExperienceYears) !== null ? Math.min(60, Math.floor(num(raw.totalExperienceYears)!)) : null,
    skills: list(raw.skills, 40),
    certifications: list(raw.certifications, 20),
    educationLevel: oneOf(EDUCATION, raw.educationLevel),
    fieldOfStudy: str(raw.fieldOfStudy),
    city: str(raw.city, 80),
    countryCode: str(raw.countryCode, 2)?.toUpperCase() ?? null,
    languages: list(raw.languages, 10),
    visaStatus: oneOf(VISAS, raw.visaStatus),
    noticePeriod: oneOf(NOTICE, raw.noticePeriod),
    expectedSalary: num(raw.expectedSalary),
    expectedSalaryCurrency: str(raw.expectedSalaryCurrency, 3)?.toUpperCase() ?? null,
    summary: str(raw.summary, 600) ?? "",
  };
}

type SeekerRow = {
  headline: string | null;
  location: string | null;
  country_code: string | null;
  visa_status: string | null;
  notice_period: string | null;
  education_level: string | null;
  field_of_study: string | null;
  total_experience_years: number | null;
  desired_salary: number | null;
  desired_salary_currency: string | null;
  cv_url: string | null;
  ai_cv_consent_at: string | null;
};

/** The profile's own details in CvProfile shape: the fallback, and the gap-filler for what a CV leaves out. */
function profileAsCv(row: SeekerRow, skills: string[]): CvProfile {
  return cleanProfile({
    headline: row.headline,
    totalExperienceYears: row.total_experience_years,
    skills,
    educationLevel: row.education_level,
    fieldOfStudy: row.field_of_study,
    city: row.location,
    countryCode: row.country_code,
    visaStatus: row.visa_status,
    noticePeriod: row.notice_period,
    expectedSalary: row.desired_salary,
    expectedSalaryCurrency: row.desired_salary_currency,
  });
}

/** CV first; where the CV is silent (visa, salary, notice — usually), the profile. Skills are the union. */
function mergeProfiles(cv: CvProfile, profile: CvProfile): CvProfile {
  const pick = <K extends keyof CvProfile>(k: K) => (cv[k] ?? profile[k]) as CvProfile[K];
  return {
    ...cv,
    headline: pick("headline"),
    totalExperienceYears: pick("totalExperienceYears"),
    educationLevel: pick("educationLevel"),
    fieldOfStudy: pick("fieldOfStudy"),
    city: pick("city"),
    countryCode: pick("countryCode"),
    visaStatus: pick("visaStatus"),
    noticePeriod: pick("noticePeriod"),
    expectedSalary: pick("expectedSalary"),
    expectedSalaryCurrency: pick("expectedSalaryCurrency"),
    skills: [...new Set([...cv.skills, ...profile.skills])].slice(0, 40),
  };
}

const LEVEL_TYPICAL_YEARS: Record<ExperienceLevel, number> = { entry: 1, mid: 3, senior: 7, executive: 12 };

function asCandidate(p: CvProfile, lastActiveAt: string | null): MatchCandidate {
  return {
    title: p.headline,
    skills: p.skills,
    years: p.totalExperienceYears ?? (p.seniority ? LEVEL_TYPICAL_YEARS[p.seniority] : null),
    educationLevel: p.educationLevel,
    location: p.city,
    visa: p.visaStatus,
    expectedSalary: p.expectedSalary,
    expectedSalaryCurrency: p.expectedSalaryCurrency,
    lastActiveAt,
  };
}

// ── ranking ─────────────────────────────────────────────────────────────────

async function rankJobs(req: Request, userId: string, profile: CvProfile, weights: MatchWeights) {
  const asUser = userClient(req);
  const today = new Date().toISOString().slice(0, 10);
  // RLS on jobs: active, not hidden by a moderator, and (for real users) never a demo employer's.
  const { data: jobs, error } = await asUser
    .from("jobs")
    .select(
      "id, title, title_ar, location_text, location_mode, employment_type, salary_min, salary_max, salary_currency, salary_period, experience_min, experience_max, experience_level, education_level_required, is_featured, created_at, employer_profiles(company_name, logo_url, license_verified), job_skills(skills(name))",
    )
    .eq("status", "active")
    .eq("hidden_by_admin", false)
    .gte("application_deadline", today)
    .order("created_at", { ascending: false })
    .limit(MAX_JOBS);
  if (error) throw error;

  const { data: applied } = await asUser.from("applications").select("job_id").eq("seeker_id", userId);
  const appliedIds = new Set((applied ?? []).map((a: { job_id: string }) => a.job_id));

  const candidate = asCandidate(profile, null);
  // deno-lint-ignore no-explicit-any
  const scored = (jobs ?? []).map((j: any) => {
    const target: MatchTarget = {
      title: j.title,
      skills: (j.job_skills ?? []).map((s: { skills: { name: string } | null }) => s.skills?.name).filter(Boolean),
      experienceMin: j.experience_min,
      experienceMax: j.experience_max,
      experienceLevel: j.experience_level,
      educationRequired: j.education_level_required,
      locationText: j.location_text,
      locationMode: j.location_mode,
      salaryMin: j.salary_min,
      salaryMax: j.salary_max,
      salaryCurrency: j.salary_currency,
      salaryPeriod: j.salary_period,
      postedAt: j.created_at,
    };
    const m = scoreMatch(candidate, target, { weights, perspective: "seeker" });
    return {
      job: {
        id: j.id,
        title: j.title,
        titleAr: j.title_ar,
        company: j.employer_profiles?.company_name ?? null,
        logoUrl: j.employer_profiles?.logo_url ?? null,
        verified: !!j.employer_profiles?.license_verified,
        locationText: j.location_text,
        locationMode: j.location_mode,
        employmentType: j.employment_type,
        salaryMin: j.salary_min,
        salaryMax: j.salary_max,
        salaryCurrency: j.salary_currency,
        salaryPeriod: j.salary_period,
        isFeatured: !!j.is_featured,
        createdAt: j.created_at,
      },
      score: m.score,
      relevance: m.relevance,
      reason: m.reason,
      reasonParts: m.reasonParts,
      matchedSkills: m.matchedSkills,
      missingSkills: m.missingSkills,
      applied: appliedIds.has(j.id),
    };
  });
  scored.sort((a, b) => b.score - a.score || Date.parse(b.job.createdAt) - Date.parse(a.job.createdAt));
  // Only jobs in the seeker's line of work. Every live job used to come back,
  // so with few HR roles on the board an HR leader's "matches" were mostly
  // finance and engineering jobs. Unknown relevance (no title or skills to go
  // on) stays in: that is a sparse profile, not a different field.
  const relevant = scored.filter((r) => r.relevance === null || r.relevance >= RELEVANT_MIN);
  return {
    results: relevant.slice(0, MAX_RESULTS).map(({ relevance: _relevance, ...r }) => r),
    totalJobs: scored.length,
    hiddenUnrelated: scored.length - relevant.length,
  };
}

// ── handler ─────────────────────────────────────────────────────────────────

Deno.serve(withOps("cv-match", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    const admin = adminClient();
    const settings = await phase2Settings(admin);
    if (!settings.cvMatchEnabled) return jsonResponse({ error: "disabled" }, 403);

    const { data: me } = await admin.from("profiles").select("role, last_active_at").eq("id", userId).maybeSingle();
    if (me?.role !== "job_seeker") return jsonResponse({ error: "seekers_only" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "rank") {
      const profile = cleanProfile((body?.profile ?? {}) as Record<string, unknown>);
      const ranked = await rankJobs(req, userId, profile, settings.weights);
      return jsonResponse({ profile, ...ranked });
    }
    if (action !== "extract") return jsonResponse({ error: "bad_action" }, 400);

    const { data: seeker } = await admin
      .from("job_seeker_profiles")
      .select("headline, location, country_code, visa_status, notice_period, education_level, field_of_study, total_experience_years, desired_salary, desired_salary_currency, cv_url, ai_cv_consent_at")
      .eq("profile_id", userId)
      .maybeSingle<SeekerRow>();
    if (!seeker) return jsonResponse({ error: "no_profile" }, 400);

    if (!seeker.ai_cv_consent_at) {
      if (body?.consent !== true) return jsonResponse({ error: "consent_required" }, 400);
      await admin.from("job_seeker_profiles").update({ ai_cv_consent_at: new Date().toISOString() }).eq("profile_id", userId);
    }

    const path = seeker.cv_url;
    if (!path || !path.startsWith(`${userId}/`)) return jsonResponse({ error: "no_cv" }, 400);

    const { data: skillRows } = await admin.from("job_seeker_skills").select("skills(name)").eq("profile_id", userId);
    const profileSkills = (skillRows ?? []).map((r: { skills: { name: string } | null }) => r.skills?.name).filter(Boolean) as string[];
    const fromProfile = profileAsCv(seeker, profileSkills);

    // The same file read before: reuse that reading, no AI call. A new upload
    // replaces the object, so its updated_at moves past the reading's.
    const fileName = path.slice(path.lastIndexOf("/") + 1);
    const { data: objects } = await admin.storage.from("cvs").list(userId, { search: fileName });
    const fileUpdated = Date.parse(objects?.find((o: { name: string }) => o.name === fileName)?.updated_at ?? "") || 0;
    const { data: last } = await admin
      .from("cv_extractions")
      .select("extracted, created_at, file_path")
      .eq("profile_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let fromCv: CvProfile | null = null;
    let cached = false;
    let fallback: string | null = null;

    if (last && last.file_path === path && Date.parse(last.created_at) >= fileUpdated) {
      fromCv = cleanProfile(last.extracted as Record<string, unknown>);
      cached = true;
    } else {
      const since = new Date(Date.now() - 864e5).toISOString();
      const { count } = await admin
        .from("cv_extractions")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", userId)
        .gte("created_at", since);
      if ((count ?? 0) >= DAILY_READS) return jsonResponse({ error: "rate_limited" }, 429);

      const verdict = await verifyUpload(admin, "cvs", path); // B4: never read a refused file
      if (!verdict.ok) {
        if (verdict.reason === "missing") return jsonResponse({ error: "cv_missing" }, 400);
        return jsonResponse({ error: "file_refused", reason: verdict.reason, message: verdict.message }, 422);
      }
      const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
      const { data: file, error: dlError } = await admin.storage.from("cvs").download(path);
      if (dlError || !file) return jsonResponse({ error: "cv_missing" }, 400);
      const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();

      try {
        if (!apiKey) throw new Error("missing ANTHROPIC_API_KEY");
        const content = await cvContent(new Uint8Array(await file.arrayBuffer()), ext);
        const text = await callClaude({
          apiKey,
          model: CV_MODEL,
          system: SYSTEM,
          content,
          schema: EXTRACT_SCHEMA,
          maxTokens: 4000,
          effort: "low",
          timeoutMs: 45_000,
        });
        const parsed = JSON.parse(text) as Record<string, unknown>;
        if (parsed.isCv === false) return jsonResponse({ error: "not_a_cv" }, 422);
        fromCv = cleanProfile(scrubDeep(parsed)); // B5: hidden instructions in a CV never reach the profile
        await admin.from("cv_extractions").insert({ profile_id: userId, file_path: path, extracted: fromCv, model: CV_MODEL });
      } catch (e) {
        if (e instanceof UnsupportedFormat) return jsonResponse({ error: "unsupported_format" }, 415);
        // AI down, slow or malformed: rank on the profile and say so.
        console.error("cv-match extract", e);
        fallback = "ai_unavailable";
      }
    }

    const profile = fromCv ? mergeProfiles(fromCv, fromProfile) : fromProfile;
    const ranked = await rankJobs(req, userId, profile, settings.weights);
    return jsonResponse({ profile, fromCv, cached, fallback, ...ranked });
  } catch (e) {
    console.error("cv-match", e);
    return jsonResponse({ error: "server_error" }, 500);
  }
}));
