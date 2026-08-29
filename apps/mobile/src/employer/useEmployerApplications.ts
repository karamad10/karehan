import { useQuery } from "@tanstack/react-query";
import type { ApplicationStatus } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useOrganization } from "./useOrganization";

export type EmployerApplication = {
  id: string;
  job_id: string;
  status: ApplicationStatus;
  created_at: string;
};

/**
 * Every application across every job this employer owns.
 *
 * Fetched as one flat list rather than per-job so the dashboard summary, the
 * ATS funnel, and the vacancy metrics can all derive from a single round trip
 * instead of one query per listing. RLS already restricts `applications` to
 * jobs the caller owns, so no explicit employer filter is needed beyond the
 * join — but we pass it anyway so the query plan uses the job index.
 */
export function useEmployerApplications() {
  // Scoped to the organisation so every member sees the same pipeline, not
  // just the jobs the founder happens to own.
  const { organizationId } = useOrganization();
  const uid = organizationId ?? undefined;
  return useQuery({
    queryKey: ["employer-applications", uid],
    enabled: !!uid,
    queryFn: async (): Promise<EmployerApplication[]> => {
      const { data, error } = await supabase
        .from("applications")
        .select("id, job_id, status, created_at, jobs!inner(employer_id)")
        .eq("jobs.employer_id", uid!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((a: any) => ({
        id: a.id, job_id: a.job_id, status: a.status, created_at: a.created_at,
      }));
    },
  });
}
