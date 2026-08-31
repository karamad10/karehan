// Enumerated seeker/job attributes used by the advanced search filters and the
// seeker profile. Values mirror the Postgres enums (see the 20260715* migrations);
// labels are the English source strings the app runs through i18n.t().

export const GENDERS = ["male", "female", "other", "prefer_not_to_say"] as const;
export type Gender = (typeof GENDERS)[number];
export const GENDER_LABELS: Record<Gender, string> = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

export const VISA_STATUSES = ["own_visa", "needs_sponsorship", "transferable", "visit_visa"] as const;
export type VisaStatus = (typeof VISA_STATUSES)[number];
export const VISA_STATUS_LABELS: Record<VisaStatus, string> = {
  own_visa: "Own visa",
  needs_sponsorship: "Needs sponsorship",
  transferable: "Transferable",
  visit_visa: "Visit visa",
};

export const NOTICE_PERIODS = ["immediate", "15_days", "1_month", "2_months", "3_months"] as const;
export type NoticePeriod = (typeof NOTICE_PERIODS)[number];
export const NOTICE_PERIOD_LABELS: Record<NoticePeriod, string> = {
  immediate: "Immediate",
  "15_days": "15 days",
  "1_month": "1 month",
  "2_months": "2 months",
  "3_months": "3 months",
};

export const EDUCATION_LEVELS = ["high_school", "diploma", "bachelors", "masters", "phd"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  high_school: "High school",
  diploma: "Diploma",
  bachelors: "Bachelor's",
  masters: "Master's",
  phd: "PhD",
};

export const LANGUAGE_LEVELS = ["basic", "conversational", "fluent", "native"] as const;
export type LanguageLevel = (typeof LANGUAGE_LEVELS)[number];
export const LANGUAGE_LEVEL_LABELS: Record<LanguageLevel, string> = {
  basic: "Basic",
  conversational: "Conversational",
  fluent: "Fluent",
  native: "Native",
};

export const EXPERIENCE_LEVELS = ["entry", "mid", "senior", "executive"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export const EXPERIENCE_LEVEL_LABELS: Record<ExperienceLevel, string> = {
  entry: "Entry",
  mid: "Mid",
  senior: "Senior",
  executive: "Executive",
};

// Six salary brackets (monthly, currency-agnostic). `max: null` = open-ended.
export type SalaryBracket = { id: string; label: string; min: number; max: number | null };
export const SALARY_BRACKETS: readonly SalaryBracket[] = [
  { id: "0-3000", label: "Under 3,000", min: 0, max: 3000 },
  { id: "3000-6000", label: "3,000 – 6,000", min: 3000, max: 6000 },
  { id: "6000-10000", label: "6,000 – 10,000", min: 6000, max: 10000 },
  { id: "10000-15000", label: "10,000 – 15,000", min: 10000, max: 15000 },
  { id: "15000-25000", label: "15,000 – 25,000", min: 15000, max: 25000 },
  { id: "25000-plus", label: "25,000+", min: 25000, max: null },
] as const;

export function salaryBracketById(id: string | undefined): SalaryBracket | undefined {
  return id ? SALARY_BRACKETS.find((b) => b.id === id) : undefined;
}

// Whole-year age from an ISO date-of-birth (YYYY-MM-DD). Returns null for empty
// or unparseable input.
export function ageFromDob(dob: string | null | undefined): number | null {
  if (!dob) return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

// ISO date-of-birth (YYYY-MM-DD) for someone who is exactly `age` years old today.
// Used to translate an age filter into a date_of_birth range.
export function dobForAge(age: number): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear() - age, now.getUTCMonth(), now.getUTCDate()));
  return d.toISOString().slice(0, 10);
}
