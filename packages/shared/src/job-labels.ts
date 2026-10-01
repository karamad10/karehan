import type { EmploymentType, LocationMode } from "./job-types";

// English display labels for job enums. They double as translation keys in
// the mobile i18n table, so render them through `t()`.
export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  freelance: "Freelance",
};

export const LOCATION_MODE_LABELS: Record<LocationMode, string> = {
  on_site: "On-site",
  remote: "Remote",
  hybrid: "Hybrid",
};

/** "full_time" → "Full time". Fallback for enum values added after this table. */
export function humanizeEnum(v: string): string {
  const s = v.replaceAll("_", " ").trim();
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

export function employmentTypeLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return (EMPLOYMENT_TYPE_LABELS as Record<string, string>)[v] ?? humanizeEnum(v);
}

export function locationModeLabel(v: string | null | undefined): string | null {
  if (!v) return null;
  return (LOCATION_MODE_LABELS as Record<string, string>)[v] ?? humanizeEnum(v);
}
