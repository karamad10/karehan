import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { qk } from "../lib/queryKeys";
import { computeCompleteness } from "@talentsouq/shared";
import { SEEKER_PUBLIC_COLUMNS } from "./seekerColumns";

export function useSeekerProfile() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: qk.seekerProfile(uid),
    enabled: !!uid,
    queryFn: async () => {
      const [{ data: baseRow }, { data: seekerRow }, { data: mine }, { data: exp }, { data: edu }, { data: skills }, { data: languages }, { data: certifications }] = await Promise.all([
        supabase.from("profiles").select("full_name,avatar_url").eq("id", uid!).single(),
        supabase.from("job_seeker_profiles").select(SEEKER_PUBLIC_COLUMNS).eq("profile_id", uid!).single(),
        // Your own email, phone, date of birth and CV path: only through this RPC.
        supabase.rpc("my_private_details"),
        supabase.from("work_experience").select("*").eq("profile_id", uid!).order("start_date", { ascending: false }),
        supabase.from("education").select("*").eq("profile_id", uid!).order("end_year", { ascending: false }),
        supabase.from("job_seeker_skills").select("skill_id, skills(name)").eq("profile_id", uid!),
        supabase.from("job_seeker_languages").select("language_id, level, languages(name)").eq("profile_id", uid!),
        supabase.from("job_seeker_certifications").select("certification_id, certifications(name)").eq("profile_id", uid!),
      ]);
      const own = mine?.[0];
      const base = baseRow ? { ...baseRow, email: own?.email ?? null } : null;
      const seeker = seekerRow
        ? {
            ...seekerRow,
            phone: own?.phone ?? null,
            date_of_birth: own?.date_of_birth ?? null,
            cv_url: own?.cv_url ?? null,
            cv_file_name: own?.cv_file_name ?? null,
          }
        : null;
      return {
        base,
        seeker,
        experience: exp ?? [],
        education: edu ?? [],
        skills: (skills ?? []).map((s) => ({ id: s.skill_id, name: s.skills?.name })),
        languages: (languages ?? []).map((l) => ({ id: l.language_id, name: l.languages?.name, level: l.level })),
        certifications: (certifications ?? []).map((c) => ({ id: c.certification_id, name: c.certifications?.name })),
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

  const invalidate = () => qc.invalidateQueries({ queryKey: qk.seekerProfile(uid) });
  return { uid, ...query, completeness, persistCompleteness, invalidate };
}
