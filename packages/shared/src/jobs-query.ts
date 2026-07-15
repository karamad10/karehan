import type { EducationLevel, ExperienceLevel, Gender } from "./seeker-attributes";

export type JobFilterInput = {
  keyword?: string; category?: string; employmentType?: string;
  locationMode?: string; salaryMin?: number; salaryMax?: number;
  salaryBracket?: string; postedWithinDays?: number;
  experienceLevel?: ExperienceLevel; educationLevel?: EducationLevel;
  genderPreference?: Gender; nationality?: string; designation?: string;
  country?: string; city?: string;
};
export type JobFilter = Partial<{
  keyword: string; category: string; employmentType: string;
  locationMode: string; salaryMin: number; salaryMax: number;
  salaryBracket: string; postedWithinDays: number;
  experienceLevel: ExperienceLevel; educationLevel: EducationLevel;
  genderPreference: Gender; nationality: string; designation: string;
  country: string; city: string;
}>;
export function buildJobFilter(input: JobFilterInput): JobFilter {
  const out: JobFilter = {};
  if (input.keyword?.trim()) out.keyword = input.keyword.trim();
  if (input.category) out.category = input.category;
  if (input.employmentType) out.employmentType = input.employmentType;
  if (input.locationMode) out.locationMode = input.locationMode;
  if (input.salaryMin && input.salaryMin > 0) out.salaryMin = input.salaryMin;
  if (input.salaryMax && input.salaryMax > 0) out.salaryMax = input.salaryMax;
  if (input.salaryBracket) out.salaryBracket = input.salaryBracket;
  if (input.postedWithinDays && input.postedWithinDays > 0) out.postedWithinDays = input.postedWithinDays;
  if (input.experienceLevel) out.experienceLevel = input.experienceLevel;
  if (input.educationLevel) out.educationLevel = input.educationLevel;
  if (input.genderPreference) out.genderPreference = input.genderPreference;
  if (input.nationality?.trim()) out.nationality = input.nationality.trim();
  if (input.designation?.trim()) out.designation = input.designation.trim();
  if (input.country?.trim()) out.country = input.country.trim();
  if (input.city?.trim()) out.city = input.city.trim();
  return out;
}
