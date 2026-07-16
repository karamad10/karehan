import type {
  EducationLevel,
  ExperienceLevel,
  Gender,
  LanguageLevel,
  NoticePeriod,
  VisaStatus,
} from "./seeker-attributes";

export const CANDIDATE_SORTS = [
  "most_recent",
  "most_relevant",
  "salary_asc",
  "salary_desc",
  "completeness",
] as const;
export type CandidateSort = (typeof CANDIDATE_SORTS)[number];
export const CANDIDATE_SORT_LABELS: Record<CandidateSort, string> = {
  most_recent: "Most recent",
  most_relevant: "Most relevant",
  salary_asc: "Salary (low to high)",
  salary_desc: "Salary (high to low)",
  completeness: "Profile completeness",
};
export const DEFAULT_CANDIDATE_SORT: CandidateSort = "most_recent";

// Raw filter state held by the UI. Everything optional; empty means "no filter".
export type CandidateFilterInput = {
  keyword?: string;
  location?: string;
  willingToRelocate?: boolean;
  nationality?: string;
  gender?: Gender;
  ageMin?: number;
  ageMax?: number;
  experienceMin?: number;
  experienceMax?: number;
  experienceLevel?: ExperienceLevel;
  category?: string;
  educationLevel?: EducationLevel;
  fieldOfStudy?: string;
  certification?: string;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  visaStatus?: VisaStatus;
  noticePeriod?: NoticePeriod;
  hasDrivingLicense?: boolean;
  drivingLicenseType?: string;
  language?: string;
  languageLevel?: LanguageLevel;
  lastActiveWithinDays?: number;
  sort?: CandidateSort;
};

// Cleaned filter with blanks/zeros dropped. Same shape, so the hook can read it
// directly when composing the Supabase query.
export type CandidateFilter = Omit<CandidateFilterInput, "sort"> & { sort: CandidateSort };

const str = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);
const posInt = (v: number | undefined) => (typeof v === "number" && v > 0 ? v : undefined);
const nonNegInt = (v: number | undefined) =>
  typeof v === "number" && v >= 0 && Number.isFinite(v) ? v : undefined;

export function buildCandidateFilter(input: CandidateFilterInput): CandidateFilter {
  const out: CandidateFilter = { sort: input.sort ?? DEFAULT_CANDIDATE_SORT };
  if (str(input.keyword)) out.keyword = str(input.keyword);
  if (str(input.location)) out.location = str(input.location);
  if (input.willingToRelocate) out.willingToRelocate = true;
  if (str(input.nationality)) out.nationality = str(input.nationality);
  if (input.gender) out.gender = input.gender;
  if (nonNegInt(input.ageMin) !== undefined) out.ageMin = input.ageMin;
  if (nonNegInt(input.ageMax) !== undefined) out.ageMax = input.ageMax;
  if (nonNegInt(input.experienceMin) !== undefined) out.experienceMin = input.experienceMin;
  if (nonNegInt(input.experienceMax) !== undefined) out.experienceMax = input.experienceMax;
  if (input.experienceLevel) out.experienceLevel = input.experienceLevel;
  if (str(input.category)) out.category = str(input.category);
  if (input.educationLevel) out.educationLevel = input.educationLevel;
  if (str(input.fieldOfStudy)) out.fieldOfStudy = str(input.fieldOfStudy);
  if (str(input.certification)) out.certification = str(input.certification);
  if (posInt(input.salaryMin)) out.salaryMin = input.salaryMin;
  if (posInt(input.salaryMax)) out.salaryMax = input.salaryMax;
  if (str(input.currency)) out.currency = str(input.currency);
  if (input.visaStatus) out.visaStatus = input.visaStatus;
  if (input.noticePeriod) out.noticePeriod = input.noticePeriod;
  if (input.hasDrivingLicense) out.hasDrivingLicense = true;
  if (str(input.drivingLicenseType)) out.drivingLicenseType = str(input.drivingLicenseType);
  if (str(input.language)) out.language = str(input.language);
  if (input.languageLevel) out.languageLevel = input.languageLevel;
  if (posInt(input.lastActiveWithinDays)) out.lastActiveWithinDays = input.lastActiveWithinDays;
  return out;
}

// Count of active filters (ignoring sort), for the "Filters (n)" badge.
export function countCandidateFilters(input: CandidateFilterInput): number {
  const { sort, ...rest } = buildCandidateFilter(input);
  void sort;
  return Object.values(rest).filter((v) => v !== undefined && v !== false).length;
}
