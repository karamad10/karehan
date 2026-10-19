// A lightweight, deterministic "Job Match" score (0–5) for a seeker vs a job.
// Pure and unit-tested; rendered as 5 dots. Signals we can compute cheaply from
// data already on the client: skills overlap (primary) and location match.
// Returns 0 unless both the seeker's profile and the job list skills (caller
// hides the indicator): a match label is only ever drawn from a real profile.
export type JobMatchInput = {
  jobSkillIds?: string[] | null;
  seekerSkillIds?: string[] | null;
  jobLocationText?: string | null;
  seekerLocation?: string | null;
};

function locationMatches(jobLoc?: string | null, seekerLoc?: string | null): boolean {
  if (!jobLoc || !seekerLoc) return false;
  const a = jobLoc.toLowerCase();
  const b = seekerLoc.toLowerCase();
  // Token overlap on city/country words ("Riyadh, Saudi Arabia" ~ "Riyadh").
  const tokens = (s: string) => s.split(/[\s,]+/).filter((w) => w.length >= 3);
  const bt = new Set(tokens(b));
  return tokens(a).some((w) => bt.has(w));
}

/**
 * 0–5 match score.
 * - Skills: share of the job's required skills the seeker has → up to 4 points.
 * - Location: a city/country token match adds 1 point.
 * 0 when the seeker's profile or the job has no skills: location alone (or a
 * neutral baseline) would put "Good match" on a card with nothing behind it.
 * Otherwise clamped to 1–5.
 */
export function jobMatchScore(input: JobMatchInput): number {
  const jobSkills = input.jobSkillIds ?? [];
  const seekerSkills = new Set(input.seekerSkillIds ?? []);
  if (seekerSkills.size === 0 || jobSkills.length === 0) return 0;

  const matched = jobSkills.filter((id) => seekerSkills.has(id)).length;
  let score = (matched / jobSkills.length) * 4;
  if (locationMatches(input.jobLocationText, input.seekerLocation)) score += 1;

  return Math.max(1, Math.min(5, Math.round(score)));
}
