import { supabase } from "../lib/supabase";

/**
 * CV Match and Quick Hire (Phase 2). The ranking runs in the `cv-match` and
 * `quick-hire` Edge Functions with the shared match score
 * (supabase/functions/_shared/match-score.ts); these types mirror what they return.
 */

export type VisaStatus = "own_visa" | "needs_sponsorship" | "transferable" | "visit_visa";
export type Seniority = "entry" | "mid" | "senior" | "executive";

/** One piece of a result's reason line; rendered in the user's language by <ReasonLine>. */
export type ReasonPart =
  | { code: "skills"; matched: number; total: number }
  | { code: "title_fits" }
  | { code: "related" }
  | { code: "salary_fits" }
  | { code: "salary_slightly_above" }
  | { code: "salary_above" }
  | { code: "less_experience" }
  | { code: "years"; years: number }
  | { code: "remote" }
  | { code: "place"; text: string }
  | { code: "visa"; visa: VisaStatus };

type Scored = {
  score: number;
  reason: string;
  reasonParts: ReasonPart[];
  matchedSkills: string[];
  missingSkills: string[];
};

/** What CV Match knows about the seeker: read from the CV, then corrected by them. */
export type CvProfile = {
  headline: string | null;
  seniority: Seniority | null;
  totalExperienceYears: number | null;
  skills: string[];
  certifications: string[];
  educationLevel: "high_school" | "diploma" | "bachelors" | "masters" | "phd" | null;
  fieldOfStudy: string | null;
  city: string | null;
  countryCode: string | null;
  languages: string[];
  visaStatus: VisaStatus | null;
  noticePeriod: "immediate" | "15_days" | "1_month" | "2_months" | "3_months" | null;
  expectedSalary: number | null;
  expectedSalaryCurrency: string | null;
  summary: string;
};

export type CvJobResult = Scored & {
  job: {
    id: string;
    title: string;
    titleAr: string | null;
    company: string | null;
    logoUrl: string | null;
    verified: boolean;
    locationText: string | null;
    locationMode: "on_site" | "remote" | "hybrid" | null;
    employmentType: string | null;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryCurrency: string | null;
    salaryPeriod: string | null;
    isFeatured: boolean;
    createdAt: string;
  };
  applied: boolean;
};

export type CvMatchResponse = {
  profile: CvProfile;
  /** What the AI read, before the profile filled its gaps; null on the fallback. */
  fromCv?: CvProfile | null;
  cached?: boolean;
  /** Set when the AI could not read the CV and the profile was used instead. */
  fallback?: string | null;
  results: CvJobResult[];
  totalJobs: number;
  /** Live jobs left out because they are in a different line of work. */
  hiddenUnrelated?: number;
};

/** The employer's visa answer: who fully fits. "any" = we sponsor. */
export type VisaAnswer = "own_visa" | "transferable" | "any";

export type QuickHireAnswers = {
  role: string;
  seniority: Seniority | null;
  visa: VisaAnswer;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  jobId?: string | null;
};

export type QuickHireCandidate = {
  id: string;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  location: string | null;
  years: number | null;
  visaStatus: VisaStatus | null;
  noticePeriod: string | null;
  desiredSalary: number | null;
  desiredSalaryCurrency: string | null;
  hasCv: boolean;
};

export type QuickHireResponse = {
  target: { title: string; skills: string[] };
  results: (Scored & { candidate: QuickHireCandidate })[];
  total: number;
};

/**
 * A refusal the screens explain in words of their own: "disabled",
 * "consent_required", "no_cv", "rate_limited", "unsupported_format",
 * "file_refused", "not_a_cv", "no_credits", "paid_only", "role_required", "server_error"…
 */
export class MatchError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "MatchError";
  }
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    let code = "server_error";
    const context = (error as { context?: { json?: () => Promise<unknown>; clone?: () => { json: () => Promise<unknown> } } }).context;
    try {
      const parsed = (await (context?.clone ? context.clone() : context)?.json?.()) as { error?: unknown } | undefined;
      if (typeof parsed?.error === "string") code = parsed.error;
    } catch {
      // Not JSON (a network failure): stays "server_error".
    }
    throw new MatchError(code);
  }
  return data as T;
}

export const cvMatchExtract = (consent: boolean) =>
  invoke<CvMatchResponse>("cv-match", { action: "extract", ...(consent ? { consent: true } : {}) });

export const cvMatchRank = (profile: CvProfile) => invoke<CvMatchResponse>("cv-match", { action: "rank", profile });

export const quickHireSearch = (answers: QuickHireAnswers) => invoke<QuickHireResponse>("quick-hire", { ...answers });

/** A CV read into a whole profile, for the seeker to check before it is saved (cv-import). */
export type ImportDraft = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  headline: string | null;
  summary: string | null;
  city: string | null;
  countryCode: string | null;
  totalExperienceYears: number | null;
  experience: {
    title: string;
    company: string;
    /** YYYY-MM */
    startMonth: string | null;
    endMonth: string | null;
    isCurrent: boolean;
    description: string;
  }[];
  education: {
    institution: string;
    degree: string | null;
    fieldOfStudy: string | null;
    startYear: number | null;
    endYear: number | null;
  }[];
  skills: string[];
  languages: string[];
  linkedinUrl: string | null;
  websiteUrl: string | null;
};

export const cvImport = (consent: boolean) =>
  invoke<{ draft: ImportDraft }>("cv-import", consent ? { consent: true } : {});
