import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
// Withdrawal now lives in `useWithdrawApplication` (confirm + in-flight + retry,
// and it invalidates both application caches).
export function useMyApplications() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const query = useQuery({
    queryKey: ["my-applications", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("applications")
        .select("id, status, created_at, job_id, is_external, jobs(title, apply_url, is_confidential, employer_profiles(company_name))")
        .eq("seeker_id", uid!).order("created_at", { ascending: false });
      return (data ?? []).map((a) => ({ id: a.id, status: a.status, created_at: a.created_at, job_id: a.job_id, isExternal: !!a.is_external, applyUrl: a.jobs?.apply_url ?? null, title: a.jobs?.title, company: a.jobs?.employer_profiles?.company_name, isConfidential: !!a.jobs?.is_confidential }));
    },
  });
  return { uid, ...query };
}
