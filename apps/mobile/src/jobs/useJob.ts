import { useQuery } from "@tanstack/react-query";
import { JOB_COLUMNS } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";

export function useJob(id?: string) {
  return useQuery({
    queryKey: ["job", id],
    enabled: !!id,
    queryFn: async () => {
      const { data: job } = await supabase
        .from("jobs")
        .select(`${JOB_COLUMNS}, employer_profiles(company_name, logo_url, industry, description, is_featured_employer)`)
        .eq("id", id!)
        .single();
      const { data: skills } = await supabase
        .from("job_skills")
        .select("skills(name)")
        .eq("job_id", id!);
      return {
        job,
        company: (job as any)?.employer_profiles,
        skills: (skills ?? []).map((s) => s.skills?.name).filter(Boolean) as string[],
      };
    },
  });
}
