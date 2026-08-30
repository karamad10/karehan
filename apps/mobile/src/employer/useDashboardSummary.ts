import { useMemo } from "react";
import { isVisibleToSeekers } from "@talentsouq/shared";
import { useEmployerJobs } from "../jobs/useEmployerJobs";
import { useEmployerApplications } from "./useEmployerApplications";
import { useInterviewsThisWeek } from "./useInterviews";
import { greetingFor } from "../lib/greeting";

/** An application counts as "new" for this many days after it arrives. */
export const NEW_APPLICATION_WINDOW_DAYS = 7;

export type DashboardSummary = {
  openPositions: number;
  newApplications: number;
  offersPending: number;
  interviewsThisWeek: number;
};

// Re-exported: the greeting is shared with the seeker home, so it lives in
// src/lib/greeting.ts rather than inside an employer-only module.
export { greetingFor, type Greeting } from "../lib/greeting";

/**
 * The Welcome card's four stat tiles (spec, `GET /dashboard/summary`).
 *
 * There is no `/dashboard/summary` endpoint — this app talks to Supabase
 * directly — so the four numbers are composed from the queries that already
 * back the sections below. The definitions the spec leaves open:
 *   - "new applications" = arrived in the last NEW_APPLICATION_WINDOW_DAYS
 *   - "offers pending"   = applications sitting at status 'offer'
 *   - "interviews this week" = scheduled interviews in the next 7 days
 */
export function useDashboardSummary() {
  const jobs = useEmployerJobs();
  const apps = useEmployerApplications();
  const interviews = useInterviewsThisWeek();

  // The clock is the query's `dataUpdatedAt`, not `Date.now()`: it keeps the
  // memo pure and dates "new" relative to when the data was actually fetched.
  const appsData = apps.data;
  const appsUpdatedAt = apps.dataUpdatedAt;
  const jobsData = jobs.data;

  const summary: DashboardSummary = useMemo(() => {
    const cutoff = (appsUpdatedAt || 0) - NEW_APPLICATION_WINDOW_DAYS * 86_400_000;
    const all = appsData ?? [];
    return {
      openPositions: (jobsData ?? []).filter((j) => isVisibleToSeekers(j as never)).length,
      newApplications: all.filter((a) => new Date(a.created_at).getTime() >= cutoff).length,
      offersPending: all.filter((a) => a.status === "offer").length,
      interviewsThisWeek: interviews.count,
    };
  }, [jobsData, appsData, appsUpdatedAt, interviews.count]);

  return {
    summary,
    greeting: greetingFor(),
    isLoading: jobs.isLoading || apps.isLoading || interviews.isLoading,
    isError: jobs.isError || apps.isError || interviews.isError,
    isRefetching: jobs.isRefetching || apps.isRefetching || interviews.isRefetching,
    refetch: () => { jobs.refetch(); apps.refetch(); interviews.refetch(); },
  };
}
