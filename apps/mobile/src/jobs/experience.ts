import { interpolate } from "../i18n/translate";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

// Human label for a job's experience range, e.g. "5–7 yrs exp", "5+ yrs exp",
// "up to 7 yrs exp". Returns null when no experience is set so callers can skip
// rendering. Pass a translator (i18n.t) to localize it; each shape is one
// interpolated key, so Arabic can put the number where Arabic puts it. The
// default translator keeps the English wording. The validity rule (min<=max)
// lives in postJobSchema.
export function formatExperience(
  min: number | null | undefined,
  max: number | null | undefined,
  t: Translate = interpolate,
): string | null {
  const hasMin = min != null;
  const hasMax = max != null;
  if (hasMin && hasMax) return min === max ? t("{n} yrs exp", { n: min }) : t("{min}–{max} yrs exp", { min, max });
  if (hasMin) return t("{n}+ yrs exp", { n: min });
  if (hasMax) return t("up to {n} yrs exp", { n: max });
  return null;
}

/** Years each level stands for when a job gives a level but no range (same table the matcher uses). */
const LEVEL_YEARS: Record<string, [number, number | null]> = {
  entry: [0, 2],
  mid: [2, 5],
  senior: [5, 10],
  executive: [10, null],
};

/**
 * Experience for a job card, never blank: the range when the job states one,
 * the range its level implies when it only has a level, otherwise "Any
 * experience" — so every card in a list carries the same facts.
 */
export function jobExperienceLabel(
  job: { experience_min?: number | null; experience_max?: number | null; experience_level?: string | null },
  t: Translate = interpolate,
): string {
  const stated = formatExperience(job.experience_min, job.experience_max, t);
  if (stated) return stated;
  const level = job.experience_level ? LEVEL_YEARS[job.experience_level] : undefined;
  if (level) return formatExperience(level[0] || null, level[1], t) ?? t("Any experience");
  return t("Any experience");
}
