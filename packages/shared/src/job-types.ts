export const EMPLOYMENT_TYPES = ["full_time","part_time","contract","freelance"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const LOCATION_MODES = ["on_site","remote","hybrid"] as const;
export type LocationMode = (typeof LOCATION_MODES)[number];
export const JOB_STATUSES = ["draft","active","paused","closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];
