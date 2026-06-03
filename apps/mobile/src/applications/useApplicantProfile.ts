import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

export function useApplicantProfile(seekerId?: string) {
  return useQuery({
    queryKey: ["applicant-profile", seekerId], enabled: !!seekerId,
    queryFn: async () => {
      const [{ data: base }, { data: seeker }, { data: exp }, { data: edu }, { data: skills }] = await Promise.all([
        supabase.from("profiles").select("full_name, avatar_url").eq("id", seekerId!).single(),
        supabase.from("job_seeker_profiles").select("*").eq("profile_id", seekerId!).single(),
        supabase.from("work_experience").select("*").eq("profile_id", seekerId!).order("start_date", { ascending: false }),
        supabase.from("education").select("*").eq("profile_id", seekerId!).order("end_year", { ascending: false }),
        supabase.from("job_seeker_skills").select("skill_id, skills(name)").eq("profile_id", seekerId!),
      ]);
      return { base, seeker, experience: exp ?? [], education: edu ?? [], skills: (skills ?? []).map((s: any) => ({ id: s.skill_id, name: s.skills?.name })) };
    },
  });
}
