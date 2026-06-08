import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

export function useJobApplicants(jobId?: string) {
  return useQuery({
    queryKey: ["job-applicants", jobId], enabled: !!jobId,
    queryFn: async () => {
      const { data, error } = await supabase.from("applications")
        .select("id, status, created_at, seeker_id, job_seeker_profiles(headline, profiles(full_name, avatar_url))")
        .eq("job_id", jobId!).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((a: any) => ({
        id: a.id, status: a.status, created_at: a.created_at, seeker_id: a.seeker_id,
        name: a.job_seeker_profiles?.profiles?.full_name,
        avatar_url: a.job_seeker_profiles?.profiles?.avatar_url,
        headline: a.job_seeker_profiles?.headline,
      }));
    },
  });
}
