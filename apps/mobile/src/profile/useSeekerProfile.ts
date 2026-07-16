import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { computeCompleteness } from "@talentsouq/shared";

export function useSeekerProfile() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["seeker-profile", uid],
    enabled: !!uid,
    queryFn: async () => {
      const [{ data: base }, { data: seeker }, { data: exp }, { data: edu }, { data: skills }, { data: languages }, { data: certifications }] = await Promise.all([
        supabase.from("profiles").select("full_name,avatar_url").eq("id", uid!).single(),
        supabase.from("job_seeker_profiles").select("*").eq("profile_id", uid!).single(),
        supabase.from("work_experience").select("*").eq("profile_id", uid!).order("start_date", { ascending: false }),
        supabase.from("education").select("*").eq("profile_id", uid!).order("end_year", { ascending: false }),
        supabase.from("job_seeker_skills").select("skill_id, skills(name)").eq("profile_id", uid!),
        supabase.from("job_seeker_languages").select("language_id, level, languages(name)").eq("profile_id", uid!),
        supabase.from("job_seeker_certifications").select("certification_id, certifications(name)").eq("profile_id", uid!),
      ]);
      return {
        base,
        seeker,
        experience: exp ?? [],
        education: edu ?? [],
        skills: (skills ?? []).map((s: any) => ({ id: s.skill_id, name: s.skills?.name })),
        languages: (languages ?? []).map((l: any) => ({ id: l.language_id, name: l.languages?.name, level: l.level })),
        certifications: (certifications ?? []).map((c: any) => ({ id: c.certification_id, name: c.certifications?.name })),
      };
    },
  });

  const completeness = query.data
    ? computeCompleteness({
        hasPhoto: !!query.data.base?.avatar_url,
        hasHeadline: !!query.data.seeker?.headline,
        hasBio: !!query.data.seeker?.bio,
        experienceCount: query.data.experience.length,
        educationCount: query.data.education.length,
        skillCount: query.data.skills.length,
        hasCv: !!query.data.seeker?.cv_url,
      })
    : 0;

  const persistCompleteness = useMutation({
    mutationFn: async (pct: number) => {
      await supabase.from("job_seeker_profiles").update({ completeness_pct: pct }).eq("profile_id", uid!);
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["seeker-profile", uid] });
  return { uid, ...query, completeness, persistCompleteness, invalidate };
}
