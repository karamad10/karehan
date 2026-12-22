// The CV import prompt, output shape and clean-up, shared with the AI
// evaluation set (supabase/tests/ai-eval) so it tests what production sends.

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const MONTH = "Month as YYYY-MM. If the CV gives only a year, use YYYY-01. Null when not stated.";

export const IMPORT_SCHEMA = {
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

export const SYSTEM = `You read CVs for TalentSouq, a recruitment app in the Gulf, and turn them into a profile the person will check before saving.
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

export function cleanDraft(raw: Record<string, unknown>): ImportDraft {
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
