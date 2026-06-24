// Human label for a job's experience range, e.g. "5–7 yrs exp", "5+ yrs exp",
// "up to 7 yrs exp". Returns null when no experience is set so callers can skip
// rendering. Pass a translator (i18n.t) to localize the "yrs exp"/"up to" words;
// the default identity translator keeps the English wording. The validity rule
// (min<=max) lives in postJobSchema.
export function formatExperience(
  min: number | null | undefined,
  max: number | null | undefined,
  t: (s: string) => string = (s) => s,
): string | null {
  const hasMin = min != null;
  const hasMax = max != null;
  const yrs = t("yrs exp");
  if (hasMin && hasMax) return min === max ? `${min} ${yrs}` : `${min}–${max} ${yrs}`;
  if (hasMin) return `${min}+ ${yrs}`;
  if (hasMax) return `${t("up to")} ${max} ${yrs}`;
  return null;
}
