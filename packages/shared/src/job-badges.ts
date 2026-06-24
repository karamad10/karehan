// Small, pure badge derivation for job cards. Kept here (not in the app) so the
// rules are unit-tested and shared. Badges are intentionally simple for now and
// easy to extend (e.g. an "External" apply type or employer-set "Urgent" flag).
export type JobBadgeTone = "apply" | "new" | "soon";
export type JobBadge = { key: string; label: string; tone: JobBadgeTone };

const DAY_MS = 86_400_000;

export type JobBadgeInput = {
  created_at?: string | null;
  application_deadline?: string | null;
  apply_url?: string | null;
};

/**
 * Derives the badges shown on a job card.
 * - "External" when the job links off-platform, else "Easy Apply" (in-app).
 * - "New": posted within the last 7 days.
 * - "Closing soon": deadline is today..7 days out (not already past).
 */
export function jobBadges(job: JobBadgeInput, now: number = Date.now()): JobBadge[] {
  const badges: JobBadge[] = [
    job.apply_url
      ? { key: "external", label: "External", tone: "apply" }
      : { key: "easy_apply", label: "Easy Apply", tone: "apply" },
  ];

  if (job.created_at) {
    const age = now - new Date(job.created_at).getTime();
    if (age >= 0 && age <= 7 * DAY_MS) badges.push({ key: "new", label: "New", tone: "new" });
  }

  if (job.application_deadline) {
    // Deadlines are date-only (YYYY-MM-DD); treat end-of-day as the cutoff.
    const deadline = new Date(`${job.application_deadline}T23:59:59`).getTime();
    if (!Number.isNaN(deadline)) {
      const left = deadline - now;
      if (left >= 0 && left <= 7 * DAY_MS) badges.push({ key: "closing", label: "Closing soon", tone: "soon" });
    }
  }

  return badges;
}
