import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  buildCandidateFilter,
  dobForAge,
  jobMatchScore,
  type CandidateFilter,
  type CandidateFilterInput,
} from "@talentsouq/shared";
import { supabase } from "../lib/supabase";

export type DirectorySeeker = {
  id: string;
  name: string;
  headline: string | null;
  location: string | null;
  avatarUrl: string | null;
  skills: string[];
  languages: { name: string; level: string }[];
  certifications: string[];
  lastActiveAt: string | null;
  gender: string | null;
  nationality: string | null;
  dateOfBirth: string | null;
  visaStatus: string | null;
  noticePeriod: string | null;
  educationLevel: string | null;
  fieldOfStudy: string | null;
  totalExperienceYears: number | null;
  desiredSalary: number | null;
  desiredSalaryCurrency: string | null;
  willingToRelocate: boolean;
  hasDrivingLicense: boolean;
  drivingLicenseType: string | null;
  completenessPct: number;
};

const PAGE_SIZE = 20;

const SELECT =
  "profile_id, headline, location, gender, nationality, date_of_birth, visa_status, notice_period, " +
  "education_level, field_of_study, total_experience_years, desired_salary, desired_salary_currency, " +
  "willing_to_relocate, has_driving_license, driving_license_type, completeness_pct, " +
  "profiles!inner(full_name, avatar_url, last_active_at), " +
  "job_seeker_skills(skills(name)), " +
  "job_seeker_languages(level, languages(name)), " +
  "job_seeker_certifications(certifications(name))";

// Resolves the profile_ids matching a language/certification sub-filter, so the
// main query can constrain with `.in(...)` (avoids fragile nested embedded filters).
async function idsForLanguage(name: string, level?: string): Promise<Set<string>> {
  let q = supabase.from("job_seeker_languages").select("profile_id, languages!inner(name)").ilike("languages.name", `%${name}%`);
  if (level) q = q.eq("level", level as never);
  const { data, error } = await q;
  if (error) throw error;
  return new Set((data ?? []).map((r: any) => r.profile_id));
}
async function idsForCertification(name: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("job_seeker_certifications")
    .select("profile_id, certifications!inner(name)")
    .ilike("certifications.name", `%${name}%`);
  if (error) throw error;
  return new Set((data ?? []).map((r: any) => r.profile_id));
}

// Resolves language/certification sub-filters into a profile_id set (null when
// neither filter is active). Shared by the directory and the live count.
async function resolveRestrictIds(f: CandidateFilter): Promise<Set<string> | null> {
  let restrictIds: Set<string> | null = null;
  if (f.language) {
    restrictIds = await idsForLanguage(f.language, f.languageLevel);
  }
  if (f.certification) {
    const certIds = await idsForCertification(f.certification);
    restrictIds = restrictIds ? new Set([...restrictIds].filter((id) => certIds.has(id))) : certIds;
  }
  return restrictIds;
}

// Applies the cleaned scalar filters to a job_seeker_profiles query builder.
// Shared by the directory and the live count so the two never drift apart.
function applyCandidateFilters(q: any, f: CandidateFilter): any {
  // Strip PostgREST .or() metacharacters, mirroring the job-feed keyword search.
  const kw = f.keyword ? f.keyword.replace(/[,()%]/g, " ").trim() : "";
  if (kw) q = q.or(`headline.ilike.%${kw}%,location.ilike.%${kw}%,field_of_study.ilike.%${kw}%`);
  if (f.location) q = q.ilike("location", `%${f.location}%`);
  if (f.willingToRelocate) q = q.eq("willing_to_relocate", true);
  if (f.nationality) q = q.ilike("nationality", `%${f.nationality}%`);
  if (f.gender) q = q.eq("gender", f.gender);
  // age >= min ⇒ born on/before dobForAge(min); age <= max ⇒ born on/after dobForAge(max)
  if (f.ageMin !== undefined) q = q.lte("date_of_birth", dobForAge(f.ageMin));
  if (f.ageMax !== undefined) q = q.gte("date_of_birth", dobForAge(f.ageMax));
  if (f.experienceMin !== undefined) q = q.gte("total_experience_years", f.experienceMin);
  if (f.experienceMax !== undefined) q = q.lte("total_experience_years", f.experienceMax);
  if (f.category) q = q.or(`headline.ilike.%${f.category}%,field_of_study.ilike.%${f.category}%`);
  if (f.educationLevel) q = q.eq("education_level", f.educationLevel);
  if (f.fieldOfStudy) q = q.ilike("field_of_study", `%${f.fieldOfStudy}%`);
  if (f.salaryMin) q = q.gte("desired_salary", f.salaryMin);
  if (f.salaryMax) q = q.lte("desired_salary", f.salaryMax);
  if (f.currency) q = q.eq("desired_salary_currency", f.currency);
  if (f.visaStatus) q = q.eq("visa_status", f.visaStatus);
  if (f.noticePeriod) q = q.eq("notice_period", f.noticePeriod);
  if (f.hasDrivingLicense) q = q.eq("has_driving_license", true);
  if (f.drivingLicenseType) q = q.ilike("driving_license_type", `%${f.drivingLicenseType}%`);
  if (f.lastActiveWithinDays) {
    q = q.gte("profiles.last_active_at", new Date(Date.now() - f.lastActiveWithinDays * 864e5).toISOString());
  }
  return q;
}

function mapRow(s: any): DirectorySeeker {
  return {
    id: s.profile_id,
    name: s.profiles?.full_name ?? "Candidate",
    headline: s.headline,
    location: s.location,
    avatarUrl: s.profiles?.avatar_url ?? null,
    skills: (s.job_seeker_skills ?? []).map((j: any) => j.skills?.name).filter(Boolean),
    languages: (s.job_seeker_languages ?? [])
      .map((j: any) => ({ name: j.languages?.name, level: j.level }))
      .filter((l: any) => l.name),
    certifications: (s.job_seeker_certifications ?? []).map((j: any) => j.certifications?.name).filter(Boolean),
    lastActiveAt: s.profiles?.last_active_at ?? null,
    gender: s.gender,
    nationality: s.nationality,
    dateOfBirth: s.date_of_birth,
    visaStatus: s.visa_status,
    noticePeriod: s.notice_period,
    educationLevel: s.education_level,
    fieldOfStudy: s.field_of_study,
    totalExperienceYears: s.total_experience_years,
    desiredSalary: s.desired_salary,
    desiredSalaryCurrency: s.desired_salary_currency,
    willingToRelocate: !!s.willing_to_relocate,
    hasDrivingLicense: !!s.has_driving_license,
    drivingLicenseType: s.driving_license_type,
    completenessPct: s.completeness_pct ?? 0,
  };
}

// Server-side candidate directory: pushes the structured filters + sort into
// Supabase and pages through results. Language / certification filters are
// resolved to profile_ids first, then applied with `.in(...)`.
export function useSeekerDirectory(input: CandidateFilterInput) {
  const f = buildCandidateFilter(input);
  return useInfiniteQuery({
    queryKey: ["seeker-directory", f],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<DirectorySeeker[]> => {
      const restrictIds = await resolveRestrictIds(f);
      if (restrictIds && restrictIds.size === 0) return [];

      const offset = pageParam as number;
      let q = supabase.from("job_seeker_profiles").select(SELECT).range(offset, offset + PAGE_SIZE - 1);
      if (restrictIds) q = q.in("profile_id", [...restrictIds]);
      q = applyCandidateFilters(q, f);

      // Sort (most_relevant is ranked client-side in the screen).
      if (f.sort === "salary_asc") q = q.order("desired_salary", { ascending: true, nullsFirst: false });
      else if (f.sort === "salary_desc") q = q.order("desired_salary", { ascending: false, nullsFirst: false });
      else if (f.sort === "completeness") q = q.order("completeness_pct", { ascending: false });
      // "profiles(last_active_at)" orders the PARENT rows by the to-one embed;
      // the foreignTable option would only reorder rows inside the embed.
      else q = q.order("profiles(last_active_at)", { ascending: false, nullsFirst: false });

      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []).map(mapRow);
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}

/** Live count of candidates matching the (draft) filters — drives the
 * "Show N candidates" button on the filters screen. */
export function useSeekerDirectoryCount(input: CandidateFilterInput, opts?: { enabled?: boolean }) {
  const f = buildCandidateFilter(input);
  return useQuery({
    queryKey: ["seeker-directory-count", f],
    enabled: opts?.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const restrictIds = await resolveRestrictIds(f);
      if (restrictIds && restrictIds.size === 0) return 0;
      let q = supabase
        .from("job_seeker_profiles")
        .select("profile_id, profiles!inner(last_active_at)", { count: "exact", head: true });
      if (restrictIds) q = q.in("profile_id", [...restrictIds]);
      q = applyCandidateFilters(q, f);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
  });
}

export type RankedSeeker = DirectorySeeker & { match: number };
const activityTs = (s: string | null) => (s ? Date.parse(s) : 0);

/**
 * Ranks seekers by job-fit for the "Most relevant" sort. Best match first, then
 * most-recently-active as the tiebreaker. When no job is selected it falls back
 * to recency only (all matches score 0, so order is preserved).
 */
export function rankSeekers(
  seekers: DirectorySeeker[],
  jobSkillNames: string[],
  jobLocation: string | null,
): RankedSeeker[] {
  return seekers
    .map((s) => ({
      ...s,
      match: jobMatchScore({
        jobSkillIds: jobSkillNames,
        seekerSkillIds: s.skills,
        jobLocationText: jobLocation,
        seekerLocation: s.location,
      }),
    }))
    .sort((a, b) => b.match - a.match || activityTs(b.lastActiveAt) - activityTs(a.lastActiveAt));
}

/** Adds match scores without re-sorting — preserves the server sort order. */
export function scoreSeekers(
  seekers: DirectorySeeker[],
  jobSkillNames: string[],
  jobLocation: string | null,
): RankedSeeker[] {
  return seekers.map((s) => ({
    ...s,
    match: jobMatchScore({
      jobSkillIds: jobSkillNames,
      seekerSkillIds: s.skills,
      jobLocationText: jobLocation,
      seekerLocation: s.location,
    }),
  }));
}
