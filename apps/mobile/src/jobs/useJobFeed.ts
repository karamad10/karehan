import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { buildJobFilter, salaryBracketById, type JobFilterInput } from "@talentsouq/shared";

const PAGE_SIZE = 20;

export function useJobFeed(filters: JobFilterInput, opts?: { enabled?: boolean }) {
  const f = buildJobFilter(filters);
  return useInfiniteQuery({
    queryKey: ["job-feed", f],
    enabled: opts?.enabled ?? true,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const offset = pageParam as number;
      const today = new Date().toISOString().slice(0, 10);
      let q = supabase.from("jobs").select("*, employer_profiles(company_name, logo_url), job_skills(skills(name))")
        .eq("status", "active").gte("application_deadline", today)
        .order("is_featured", { ascending: false }).order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      const kw = f.keyword ? f.keyword.replace(/[,()%]/g, " ").trim() : "";
      if (kw) q = q.or(`title.ilike.%${kw}%,description.ilike.%${kw}%`);
      if (f.category) q = q.eq("category", f.category);
      if (f.employmentType) q = q.eq("employment_type", f.employmentType as "full_time" | "part_time" | "contract" | "freelance");
      if (f.locationMode) q = q.eq("location_mode", f.locationMode as "on_site" | "remote" | "hybrid");
      if (f.salaryMin) q = q.gte("salary_min", f.salaryMin);
      if (f.salaryMax) q = q.lte("salary_min", f.salaryMax);
      if (f.salaryBracket) {
        const b = salaryBracketById(f.salaryBracket);
        if (b) {
          // Jobs whose salary range overlaps the bracket.
          q = q.gte("salary_max", b.min);
          if (b.max !== null) q = q.lte("salary_min", b.max);
        }
      }
      if (f.experienceLevel) q = q.eq("experience_level", f.experienceLevel);
      if (f.educationLevel) q = q.eq("education_level_required", f.educationLevel);
      if (f.genderPreference) q = q.eq("gender_preference", f.genderPreference);
      if (f.nationality) q = q.ilike("nationality_requirement", `%${f.nationality}%`);
      if (f.designation) q = q.ilike("designation", `%${f.designation}%`);
      if (f.country) q = q.ilike("location_text", `%${f.country}%`);
      if (f.city) q = q.ilike("location_text", `%${f.city}%`);
      if (f.postedWithinDays) q = q.gte("created_at", new Date(Date.now() - f.postedWithinDays * 864e5).toISOString());
      const { data, error } = await q; if (error) throw error;
      return (data ?? []).map((j: any) => ({ ...j, company: j.employer_profiles ? { name: j.employer_profiles.company_name, logo_url: j.employer_profiles.logo_url } : null, skillNames: (j.job_skills ?? []).map((s: any) => s.skills?.name).filter(Boolean) }));
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}
