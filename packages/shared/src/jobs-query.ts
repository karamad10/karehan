import type { EducationLevel, ExperienceLevel, Gender } from "./seeker-attributes";

export type JobFilterInput = {
  keyword?: string; categories?: string[]; employmentTypes?: string[];
  locationModes?: string[]; salaryMin?: number; salaryMax?: number;
  salaryBracket?: string; postedWithinDays?: number;
  experienceLevels?: ExperienceLevel[]; educationLevels?: EducationLevel[];
  genderPreferences?: Gender[]; nationality?: string; designation?: string;
  country?: string; city?: string;
};
export type JobFilter = Partial<{
  keyword: string; categories: string[]; employmentTypes: string[];
  locationModes: string[]; salaryMin: number; salaryMax: number;
  salaryBracket: string; postedWithinDays: number;
  experienceLevels: ExperienceLevel[]; educationLevels: EducationLevel[];
  genderPreferences: Gender[]; nationality: string; designation: string;
  country: string; city: string;
}>;

function cleanSelection<T extends string>(values?: readonly T[]): T[] | undefined {
  const cleaned = [...new Set((values ?? []).map((value) => value.trim() as T).filter(Boolean))];
  return cleaned.length ? cleaned : undefined;
}

export function buildJobFilter(input: JobFilterInput): JobFilter {
  const out: JobFilter = {};
  if (input.keyword?.trim()) out.keyword = input.keyword.trim();
  const categories = cleanSelection(input.categories);
  const employmentTypes = cleanSelection(input.employmentTypes);
  const locationModes = cleanSelection(input.locationModes);
  const experienceLevels = cleanSelection(input.experienceLevels);
  const educationLevels = cleanSelection(input.educationLevels);
  const genderPreferences = cleanSelection(input.genderPreferences);
  if (categories) out.categories = categories;
  if (employmentTypes) out.employmentTypes = employmentTypes;
  if (locationModes) out.locationModes = locationModes;
  if (input.salaryMin && input.salaryMin > 0) out.salaryMin = input.salaryMin;
  if (input.salaryMax && input.salaryMax > 0) out.salaryMax = input.salaryMax;
  if (input.salaryBracket) out.salaryBracket = input.salaryBracket;
  if (input.postedWithinDays && input.postedWithinDays > 0) out.postedWithinDays = input.postedWithinDays;
  if (experienceLevels) out.experienceLevels = experienceLevels;
  if (educationLevels) out.educationLevels = educationLevels;
  if (genderPreferences) out.genderPreferences = genderPreferences;
  if (input.nationality?.trim()) out.nationality = input.nationality.trim();
  if (input.designation?.trim()) out.designation = input.designation.trim();
  if (input.country?.trim()) out.country = input.country.trim();
  if (input.city?.trim()) out.city = input.city.trim();
  return out;
}
