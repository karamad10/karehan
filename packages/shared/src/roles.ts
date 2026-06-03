export const ROLES = ["job_seeker", "employer", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** Roles a user can self-select at signup (admin is internal-only). */
export const SIGNUP_ROLES = ["job_seeker", "employer"] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];
