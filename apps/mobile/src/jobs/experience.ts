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
