import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";

export function useBookmarks() {
  const { userId } = useAuth(); const uid = userId ?? undefined;
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["bookmarks", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await supabase.from("job_bookmarks").select("job_id, jobs(*, employer_profiles(company_name, logo_url))").eq("seeker_id", uid!);
      return (data ?? []).map((b: any) => ({ ...b.jobs, company: b.jobs?.employer_profiles ? { name: b.jobs.employer_profiles.company_name, logo_url: b.jobs.employer_profiles.logo_url } : null }));
    },
  });
  const ids = new Set((query.data ?? []).map((j: any) => j.id));
  const isBookmarked = (jobId: string) => ids.has(jobId);
  async function toggle(jobId: string) {
    if (!uid) return;
    if (ids.has(jobId)) await supabase.from("job_bookmarks").delete().eq("seeker_id", uid).eq("job_id", jobId);
    else await supabase.from("job_bookmarks").insert({ seeker_id: uid, job_id: jobId });
    qc.invalidateQueries({ queryKey: ["bookmarks", uid] });
  }
  return { ...query, isBookmarked, toggle };
}
