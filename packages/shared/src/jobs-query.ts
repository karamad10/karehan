export type JobFilterInput = {
  keyword?: string; category?: string; employmentType?: string;
  locationMode?: string; salaryMin?: number; postedWithinDays?: number;
};
export type JobFilter = Partial<{
  keyword: string; category: string; employmentType: string;
  locationMode: string; salaryMin: number; postedWithinDays: number;
}>;
export function buildJobFilter(input: JobFilterInput): JobFilter {
  const out: JobFilter = {};
  if (input.keyword?.trim()) out.keyword = input.keyword.trim();
  if (input.category) out.category = input.category;
  if (input.employmentType) out.employmentType = input.employmentType;
  if (input.locationMode) out.locationMode = input.locationMode;
  if (input.salaryMin && input.salaryMin > 0) out.salaryMin = input.salaryMin;
  if (input.postedWithinDays && input.postedWithinDays > 0) out.postedWithinDays = input.postedWithinDays;
  return out;
}
