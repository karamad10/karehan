import { useInfiniteQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { buildJobFilter, type JobFilterInput } from "@talentsouq/shared";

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
      if (f.postedWithinDays) q = q.gte("created_at", new Date(Date.now() - f.postedWithinDays * 864e5).toISOString());
      const { data, error } = await q; if (error) throw error;
      return (data ?? []).map((j: any) => ({ ...j, company: j.employer_profiles ? { name: j.employer_profiles.company_name, logo_url: j.employer_profiles.logo_url } : null, skillNames: (j.job_skills ?? []).map((s: any) => s.skills?.name).filter(Boolean) }));
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}
