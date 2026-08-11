import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { buildJobFilter, salaryBracketById, type JobFilter, type JobFilterInput } from "@talentsouq/shared";

const PAGE_SIZE = 20;

// Applies the cleaned filter to a jobs query builder. Shared by the feed and the
// live count so the two can never drift apart.
function applyJobFilters(q: any, f: JobFilter): any {
  const kw = f.keyword ? f.keyword.replace(/[,()%]/g, " ").trim() : "";
  if (kw) q = q.or(`title.ilike.%${kw}%,description.ilike.%${kw}%`);
  if (f.categories) q = q.in("category", f.categories);
  if (f.employmentTypes) q = q.in("employment_type", f.employmentTypes);
  if (f.locationModes) q = q.in("location_mode", f.locationModes);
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
  if (f.experienceLevels) q = q.in("experience_level", f.experienceLevels);
  if (f.educationLevels) q = q.in("education_level_required", f.educationLevels);
  if (f.genderPreferences) q = q.in("gender_preference", f.genderPreferences);
  if (f.nationality) q = q.ilike("nationality_requirement", `%${f.nationality}%`);
  if (f.designation) q = q.ilike("designation", `%${f.designation}%`);
  if (f.country) q = q.ilike("location_text", `%${f.country}%`);
  if (f.city) q = q.ilike("location_text", `%${f.city}%`);
  if (f.postedWithinDays) q = q.gte("created_at", new Date(Date.now() - f.postedWithinDays * 864e5).toISOString());
  return q;
}

const todayISO = () => new Date().toISOString().slice(0, 10);

export function useJobFeed(filters: JobFilterInput, opts?: { enabled?: boolean }) {
  const f = buildJobFilter(filters);
  return useInfiniteQuery({
    queryKey: ["job-feed", f],
    enabled: opts?.enabled ?? true,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const offset = pageParam as number;
      let q = supabase.from("jobs").select("*, employer_profiles(company_name, logo_url), job_skills(skills(name))")
        .eq("status", "active").gte("application_deadline", todayISO())
        .order("is_featured", { ascending: false }).order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      q = applyJobFilters(q, f);
      const { data, error } = await q; if (error) throw error;
      return (data ?? []).map((j: any) => ({ ...j, company: j.employer_profiles ? { name: j.employer_profiles.company_name, logo_url: j.employer_profiles.logo_url } : null, skillNames: (j.job_skills ?? []).map((s: any) => s.skills?.name).filter(Boolean) }));
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}

/** Live count of jobs matching the (draft) filters — drives the "Show N jobs"
 * button on the filters screen. `keepPreviousData` avoids the label flickering
 * to a loading state on every tweak. */
export function useJobFeedCount(filters: JobFilterInput, opts?: { enabled?: boolean }) {
  const f = buildJobFilter(filters);
  return useQuery({
    queryKey: ["job-feed-count", f],
    enabled: opts?.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase.from("jobs").select("id", { count: "exact", head: true })
        .eq("status", "active").gte("application_deadline", todayISO());
      q = applyJobFilters(q, f);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
  });
}
