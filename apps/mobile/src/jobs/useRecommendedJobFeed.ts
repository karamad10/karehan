import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { rankRecommendedJobs, type RecommendationSignals } from "./recommendations";

function withCompany(job: any) {
  return {
    ...job,
    company: job.employer_profiles
      ? { name: job.employer_profiles.company_name, logo_url: job.employer_profiles.logo_url }
      : null,
    skillNames: (job.job_skills ?? []).map((s: any) => s.skills?.name).filter(Boolean),
  };
}

export function useRecommendedJobFeed(opts?: { enabled?: boolean }) {
  const { userId } = useAuth();
  const uid = userId ?? undefined;

  return useQuery({
    queryKey: ["recommended-job-feed", uid],
    enabled: !!uid && (opts?.enabled ?? true),
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const [{ data: seeker }, { data: skills }, { data: jobs, error }] = await Promise.all([
        supabase.from("job_seeker_profiles").select("location, headline").eq("profile_id", uid!).maybeSingle(),
        supabase.from("job_seeker_skills").select("skills(name)").eq("profile_id", uid!),
        supabase
          .from("jobs")
          .select("*, employer_profiles(company_name, logo_url), job_skills(skills(name))")
          .eq("status", "active")
          .gte("application_deadline", today)
          .order("is_featured", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(80),
      ]);

      if (error) throw error;

      const signals: RecommendationSignals = {
        location: seeker?.location,
        headline: seeker?.headline,
        skills: (skills ?? []).map((s: any) => s.skills?.name).filter(Boolean),
      };

      return rankRecommendedJobs((jobs ?? []).map(withCompany), signals).slice(0, 30);
    },
  });
}
