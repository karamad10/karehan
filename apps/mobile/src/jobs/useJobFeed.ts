import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { JOB_CARD_COLUMNS, buildJobFilter, salaryBracketById, type JobFilter, type JobFilterInput } from "@talentsouq/shared";
import { withCompany } from "./jobRow";

const PAGE_SIZE = 20;

const SELECT = `${JOB_CARD_COLUMNS}, employer_profiles(company_name, logo_url, is_featured_employer, license_verified), job_skills(skills(name))` as const;

/**
 * Keyword and place go to the database search (search_jobs, migration
 * 20261222130000): it understands Arabic spelling variants, «دبي» = Dubai,
 * accountant = «محاسب», company names and skills, and ranks the results.
 * Everything else stays a plain column filter on top of it.
 */
function searchArgs(f: JobFilter): { p_query: string | null; p_location: string | null } | null {
  const p_query = f.keyword?.trim() || null;
  const p_location = [f.city, f.country].filter(Boolean).join(" ").trim() || null;
  return p_query || p_location ? { p_query, p_location } : null;
}

// Applies the cleaned filter to a jobs query builder. Shared by the feed and the
// live count so the two can never drift apart. Keyword, country and city are
// handled by search_jobs (see searchArgs).
function applyJobFilters(q: any, f: JobFilter): any {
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
      const search = searchArgs(f);
      // search_jobs returns its own ranking: no order() on top, it would replace it.
      let q: any = search
        ? supabase.rpc("search_jobs", search).select(SELECT)
        : supabase.from("jobs").select(SELECT)
            .order("is_featured", { ascending: false }).order("created_at", { ascending: false });
      q = q.eq("status", "active").gte("application_deadline", todayISO());
      q = applyJobFilters(q, f).range(offset, offset + PAGE_SIZE - 1);
      const { data, error } = await q; if (error) throw error;
      return (data ?? []).map(withCompany);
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
      const search = searchArgs(f);
      let q: any = search
        ? supabase.rpc("search_jobs", search, { count: "exact", head: true })
        : supabase.from("jobs").select("id", { count: "exact", head: true });
      q = q.eq("status", "active").gte("application_deadline", todayISO());
      q = applyJobFilters(q, f);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
  });
}
