import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
export function useMyApplications() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["my-applications", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("applications")
        .select("id, status, created_at, job_id, is_external, jobs(title, apply_url, employer_profiles(company_name))")
        .eq("seeker_id", uid!).order("created_at", { ascending: false });
      return (data ?? []).map((a: any) => ({ id: a.id, status: a.status, created_at: a.created_at, job_id: a.job_id, isExternal: !!a.is_external, applyUrl: a.jobs?.apply_url ?? null, title: a.jobs?.title, company: a.jobs?.employer_profiles?.company_name }));
    },
  });
  async function withdraw(id: string) {
    const { error } = await supabase.from("applications").delete().eq("id", id);
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["my-applications", uid] });
  }
  return { uid, ...query, withdraw };
}
