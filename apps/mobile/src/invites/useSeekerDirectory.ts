import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  buildCandidateFilter,
  jobMatchScore,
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
  /**
   * Whether a CV FILE exists, not whether `cv_url` is set. See the
   * `cv_on_file()` migration: a path with no object behind it is the normal
   * case, not the exception, and it is what made "View CV" a coin toss.
   */
  hasCv: boolean;
};

const PAGE_SIZE = 20;

/**
 * Candidate directory, served by the `search_candidates` RPC.
 *
 * The filters used to be assembled here and run against `job_seeker_profiles`
 * directly. They moved into the database so the CV-search quota the bundle spec
 * sells (2,000/month on Basic, unlimited on Premium) has somewhere it cannot be
 * dodged: the RPC charges and returns results in the same call, so there is no
 * "skip the charge" path a modified client could take. It also collapsed the
 * language/certification filters from two extra round trips into one query.
 *
 * One credit per SEARCH, not per page — the RPC only charges when offset is 0.
 */
export function useSeekerDirectory(input: CandidateFilterInput) {
  const f = buildCandidateFilter(input);
  return useInfiniteQuery({
    queryKey: ["seeker-directory", f],
    initialPageParam: 0,
    // A search costs a credit, and the charge lands before the response does.
    // Retrying a request that actually succeeded server-side would bill twice
    // for one search, so this query does not retry.
    retry: false,
    // For the same reason, results are never refetched on their own. Under the
    // app's 60s default a user who re-opened the screen, or whose phone simply
    // reconnected, silently paid for the same search again. Results only change
    // when the employer changes the query, which changes the key.
    staleTime: Infinity,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ pageParam }): Promise<DirectorySeeker[]> => {
      const { data, error } = await supabase.rpc("search_candidates", {
        p_filters: f as never,
        p_limit: PAGE_SIZE,
        p_offset: pageParam as number,
      });
      if (error) throw error;
      // The RPC already returns the DirectorySeeker shape, so there is no
      // row-mapping step left to drift out of step with the select.
      return (data ?? []) as unknown as DirectorySeeker[];
    },
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined,
  });
}

/**
 * Live count of candidates matching the (draft) filters — drives the
 * "Show N candidates" button on the filters screen.
 *
 * Deliberately a different, FREE RPC: the user is still assembling a query here
 * and has not searched yet. Charging for it would bill people for changing
 * their mind about a dropdown.
 */
export function useSeekerDirectoryCount(input: CandidateFilterInput, opts?: { enabled?: boolean }) {
  const f = buildCandidateFilter(input);
  return useQuery({
    queryKey: ["seeker-directory-count", f],
    enabled: opts?.enabled ?? true,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_candidates_count", { p_filters: f as never });
      if (error) throw error;
      return (data as number | null) ?? 0;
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
