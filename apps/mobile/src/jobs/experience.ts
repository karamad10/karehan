// Human label for a job's experience range, e.g. "5–7 yrs exp", "5+ yrs exp",
// "up to 7 yrs exp". Returns null when no experience is set so callers can skip
// rendering. Kept tiny and presentational; the validity rule (min<=max) lives in
// postJobSchema.
export function formatExperience(
  min: number | null | undefined,
  max: number | null | undefined,
): string | null {
  const hasMin = min != null;
  const hasMax = max != null;
  if (hasMin && hasMax) return min === max ? `${min} yrs exp` : `${min}–${max} yrs exp`;
  if (hasMin) return `${min}+ yrs exp`;
  if (hasMax) return `up to ${max} yrs exp`;
  return null;
}
