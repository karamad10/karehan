// CV import: read the seeker's uploaded CV and return a draft of their whole
// profile — name, contact details, summary, experience, education, skills —
// for them to check and correct in the app before anything is saved.
//
//   { consent?: true } → { draft }
//
// Nothing is written to the profile here: the app shows the draft on a review
// screen and saves what the seeker confirms. Not behind the CV Match switch:
// filling in a profile from a CV is basic onboarding, not the matching feature.
// Shares CV Match's consent (job_seeker_profiles.ai_cv_consent_at) and its
// daily read allowance (cv_extractions rows), so the two together cannot be
// used to read more than ten CVs a day.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, CV_MODEL } from "../_shared/ai.ts";
import { cvContent, UnsupportedFormat } from "../_shared/cv-read.ts";
import { withOps } from "../_shared/ops.ts";
import { verifyUpload } from "../_shared/upload-verdict.ts";

const DAILY_READS = 10;

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const MONTH = "Month as YYYY-MM. If the CV gives only a year, use YYYY-01. Null when not stated.";

const IMPORT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "isCv", "fullName", "email", "phone", "headline", "summary", "city", "countryCode",
    "totalExperienceYears", "experience", "education", "skills", "languages", "linkedinUrl", "websiteUrl",
  ],
  properties: {
    isCv: { type: "boolean", description: "False when the document is not a CV or résumé." },
    fullName: nullable({ type: "string", description: "The person's full name as written on the CV." }),
    email: nullable({ type: "string" }),
    phone: nullable({ type: "string", description: "Phone number in international format with + and country code when the CV allows it." }),
    headline: nullable({
      type: "string",
      description: "Current or most recent job title exactly as the CV writes it, keeping acronyms in capitals (e.g. CHRO, CFO, HR).",
    }),
    summary: nullable({
      type: "string",
      description: "The CV's own profile or summary paragraph, lightly tidied; if it has none, two or three sentences on who the person is professionally. First person, at most 600 characters.",
    }),
    city: nullable({ type: "string", description: "City the person lives in now, in English." }),
    countryCode: nullable({ type: "string", description: "ISO 3166-1 alpha-2 code of that country." }),
    totalExperienceYears: nullable({ type: "number" }),
    experience: {
      type: "array",
      description: "Every job on the CV, most recent first, at most 12.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "company", "startMonth", "endMonth", "isCurrent", "description"],
        properties: {
          title: { type: "string", description: "Job title as written, acronyms in capitals." },
          company: { type: "string" },
          startMonth: nullable({ type: "string", description: MONTH }),
          endMonth: nullable({ type: "string", description: MONTH }),
          isCurrent: { type: "boolean", description: "True when the CV says present / current / to date." },
          description: {
            type: "string",
            description: "What they did and achieved there, as short lines starting with '• ', at most 6 lines, from the CV's own words.",
          },
        },
      },
    },
    education: {
      type: "array",
      description: "Degrees and diplomas, most recent first, at most 6.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["institution", "degree", "fieldOfStudy", "startYear", "endYear"],
        properties: {
          institution: { type: "string" },
          degree: nullable({ type: "string", description: "e.g. MBA, BSc, Diploma." }),
          fieldOfStudy: nullable({ type: "string" }),
          startYear: nullable({ type: "integer" }),
          endYear: nullable({ type: "integer" }),
        },
      },
    },
    skills: {
      type: "array",
      items: { type: "string" },
      description: "Up to 25 concrete professional skills and tools, most important first. No generic soft skills such as 'teamwork' unless the CV lists them as skills.",
    },
    languages: { type: "array", items: { type: "string" }, description: "Spoken languages, in English (e.g. Arabic, English)." },
    linkedinUrl: nullable({ type: "string" }),
    websiteUrl: nullable({ type: "string" }),
  },
};

const SYSTEM = `You read CVs for TalentSouq, a recruitment app in the Gulf, and turn them into a profile the person will check before saving.
Copy what the CV states; never invent a job, a date, a school or a skill. A field the CV does not state is null (or an empty list).
Keep job titles, company names and school names as written, including capitals and acronyms (CHRO stays CHRO).
Write the summary, skills and city in English, even when the CV is in Arabic.
Dates: months as YYYY-MM. Experience and education most recent first.
If the document is not a CV or résumé, set isCv to false and leave the rest empty.`;

// ── cleaning what the model returned ────────────────────────────────────────

const str = (v: unknown, max = 200): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
const month = (v: unknown): string | null => {
  const s = str(v, 10);
  if (!s) return null;
  const m = /^(\d{4})-(\d{1,2})$/.exec(s) ?? /^(\d{4})$/.exec(s);
  if (!m) return null;
  const year = Number(m[1]);
  const mon = m[2] ? Math.min(12, Math.max(1, Number(m[2]))) : 1;
  if (year < 1950 || year > new Date().getFullYear() + 1) return null;
  return `${year}-${String(mon).padStart(2, "0")}`;
};
const year = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isInteger(n) && n >= 1950 && n <= new Date().getFullYear() + 10 ? n : null;
};
const list = (v: unknown, max: number, len = 80): string[] =>
  Array.isArray(v) ? [...new Set(v.map((x) => str(x, len)).filter((x): x is string => !!x))].slice(0, max) : [];

export type ImportDraft = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  headline: string | null;
  summary: string | null;
  city: string | null;
  countryCode: string | null;
  totalExperienceYears: number | null;
  experience: { title: string; company: string; startMonth: string | null; endMonth: string | null; isCurrent: boolean; description: string }[];
  education: { institution: string; degree: string | null; fieldOfStudy: string | null; startYear: number | null; endYear: number | null }[];
  skills: string[];
  languages: string[];
  linkedinUrl: string | null;
  websiteUrl: string | null;
};

function cleanDraft(raw: Record<string, unknown>): ImportDraft {
  const exp = Array.isArray(raw.experience) ? raw.experience : [];
  const edu = Array.isArray(raw.education) ? raw.education : [];
  const years = typeof raw.totalExperienceYears === "number" && raw.totalExperienceYears >= 0
    ? Math.min(60, Math.floor(raw.totalExperienceYears))
    : null;
  return {
    fullName: str(raw.fullName, 120),
    email: str(raw.email, 200),
    phone: str(raw.phone, 30),
    headline: str(raw.headline, 120),
    summary: str(raw.summary, 600),
    city: str(raw.city, 80),
    countryCode: str(raw.countryCode, 2)?.toUpperCase() ?? null,
    totalExperienceYears: years,
    experience: exp
      .map((e: Record<string, unknown>) => ({
        title: str(e?.title, 120) ?? "",
        company: str(e?.company, 120) ?? "",
        startMonth: month(e?.startMonth),
        endMonth: e?.isCurrent === true ? null : month(e?.endMonth),
        isCurrent: e?.isCurrent === true,
        description: str(e?.description, 2000) ?? "",
      }))
      .filter((e) => e.title && e.company)
      .slice(0, 12),
    education: edu
      .map((e: Record<string, unknown>) => ({
        institution: str(e?.institution, 160) ?? "",
        degree: str(e?.degree, 120),
        fieldOfStudy: str(e?.fieldOfStudy, 120),
        startYear: year(e?.startYear),
        endYear: year(e?.endYear),
      }))
      .filter((e) => e.institution)
      .slice(0, 6),
    skills: list(raw.skills, 25),
    languages: list(raw.languages, 10, 40),
    linkedinUrl: str(raw.linkedinUrl, 300),
    websiteUrl: str(raw.websiteUrl, 300),
  };
}

// ── handler ─────────────────────────────────────────────────────────────────

Deno.serve(withOps("cv-import", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    const admin = adminClient();
    const { data: me } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (me?.role !== "job_seeker") return jsonResponse({ error: "seekers_only" }, 403);

    const body = await req.json().catch(() => ({}));
    const { data: seeker } = await admin
      .from("job_seeker_profiles")
      .select("cv_url, ai_cv_consent_at")
      .eq("profile_id", userId)
      .maybeSingle<{ cv_url: string | null; ai_cv_consent_at: string | null }>();
    if (!seeker) return jsonResponse({ error: "no_profile" }, 400);

    if (!seeker.ai_cv_consent_at) {
      if (body?.consent !== true) return jsonResponse({ error: "consent_required" }, 400);
      await admin.from("job_seeker_profiles").update({ ai_cv_consent_at: new Date().toISOString() }).eq("profile_id", userId);
    }

    const path = seeker.cv_url;
    if (!path || !path.startsWith(`${userId}/`)) return jsonResponse({ error: "no_cv" }, 400);

    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin
      .from("cv_extractions")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= DAILY_READS) return jsonResponse({ error: "rate_limited" }, 429);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return jsonResponse({ error: "ai_unavailable" }, 503);

    const verdict = await verifyUpload(admin, "cvs", path); // B4: never read a refused file
    if (!verdict.ok) {
      if (verdict.reason === "missing") return jsonResponse({ error: "cv_missing" }, 400);
      return jsonResponse({ error: "file_refused", reason: verdict.reason, message: verdict.message }, 422);
    }
    const { data: file, error: dlError } = await admin.storage.from("cvs").download(path);
    if (dlError || !file) return jsonResponse({ error: "cv_missing" }, 400);
    const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();

    let content: unknown[];
    try {
      content = await cvContent(new Uint8Array(await file.arrayBuffer()), ext, "Read this CV and fill in the profile fields.");
    } catch (e) {
      if (e instanceof UnsupportedFormat) return jsonResponse({ error: "unsupported_format" }, 415);
      throw e;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(await callClaude({
        apiKey,
        model: CV_MODEL,
        system: SYSTEM,
        content,
        schema: IMPORT_SCHEMA,
        maxTokens: 8000,
        effort: "low",
        timeoutMs: 60_000,
      }));
    } catch (e) {
      console.error("cv-import read", e);
      return jsonResponse({ error: "ai_unavailable" }, 503);
    }
    if (parsed.isCv === false) return jsonResponse({ error: "not_a_cv" }, 422);

    const draft = cleanDraft(parsed);
    // Counted against the daily allowance. The `import:` prefix keeps CV
    // Match's cache (keyed on the plain file path) from mistaking it for a read
    // in its own shape.
    await admin.from("cv_extractions").insert({
      profile_id: userId,
      file_path: `import:${path}`,
      extracted: draft,
      model: CV_MODEL,
    });

    return jsonResponse({ draft });
  } catch (e) {
    console.error("cv-import", e);
    return jsonResponse({ error: "server_error" }, 500);
  }
}));
