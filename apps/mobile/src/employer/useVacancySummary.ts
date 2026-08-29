import { useMemo } from "react";
import { isExpired, isVisibleToSeekers } from "@talentsouq/shared";
import { useEmployerJobs } from "../jobs/useEmployerJobs";

/** A job is flagged "expiring" this many days before its application deadline. */
export const EXPIRING_WINDOW_DAYS = 7;

export type VacancySummary = {
  active: number;
  draft: number;
  expiring: number;
  closed: number;
};

type JobRow = { status: string; application_deadline: string };

/** Whole days from `now` until `deadline`; null when there is no deadline. */
function daysUntil(deadline: string | null | undefined, now: number): number | null {
  if (!deadline) return null;
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const end = new Date(deadline); end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - today.getTime()) / 86_400_000);
}

/**
 * Vacancy Management metric row (spec Section 2).
 *
 * `active` reuses `isVisibleToSeekers` so the number an employer sees is
 * exactly the set of listings a seeker can find — an expired-but-still-'active'
 * job counts as neither active nor closed, it counts as expiring.
 * `expiring` is the live listings whose deadline falls inside the next
 * EXPIRING_WINDOW_DAYS (the spec names the metric but not the window).
 *
 * The clock is the query's `dataUpdatedAt` rather than `Date.now()`: it keeps
 * the memo pure (it recomputes when the data does) and dates the counts to when
 * the data was actually fetched.
 */
export function useVacancySummary() {
  const query = useEmployerJobs();
  const { data, dataUpdatedAt } = query;

  const summary: VacancySummary = useMemo(() => {
    const jobs = (data ?? []) as JobRow[];
    const now = dataUpdatedAt || 0;
    let active = 0, draft = 0, expiring = 0, closed = 0;
    for (const j of jobs) {
      if (j.status === "draft") { draft += 1; continue; }
      if (j.status === "closed") { closed += 1; continue; }
      if (isVisibleToSeekers(j as never)) {
        active += 1;
        const d = daysUntil(j.application_deadline, now);
        if (d !== null && d <= EXPIRING_WINDOW_DAYS) expiring += 1;
      } else if (isExpired(j.application_deadline)) {
        // Past its deadline but never explicitly closed: still the employer's
        // problem to act on, so it stays in the expiring bucket.
        expiring += 1;
      }
    }
    return { active, draft, expiring, closed };
  }, [data, dataUpdatedAt]);

  return { ...query, summary };
}
