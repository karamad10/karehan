import { useQuery } from "@tanstack/react-query";
import { jobMatchScore } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";

export type DirectorySeeker = {
  id: string;
  name: string;
  headline: string | null;
  location: string | null;
  avatarUrl: string | null;
  skills: string[];
  lastActiveAt: string | null;
};

// Fetches a batch of seekers for the employer directory. Search is applied
// client-side across name/headline/location/skills so a single query covers all
// fields (server-side embedded-column filters can't span the joined profile).
export function useSeekerDirectory() {
  return useQuery({
    queryKey: ["seeker-directory"],
    queryFn: async (): Promise<DirectorySeeker[]> => {
      const { data, error } = await supabase
        .from("job_seeker_profiles")
        .select("profile_id, headline, location, profiles(full_name, avatar_url, last_active_at), job_seeker_skills(skills(name))")
        .limit(60);
      if (error) throw error;
      return (data ?? []).map((s: any) => ({
        id: s.profile_id,
        name: s.profiles?.full_name ?? "Candidate",
        headline: s.headline,
        location: s.location,
        avatarUrl: s.profiles?.avatar_url ?? null,
        skills: (s.job_seeker_skills ?? []).map((j: any) => j.skills?.name).filter(Boolean),
        lastActiveAt: s.profiles?.last_active_at ?? null,
      }));
    },
  });
}

export function filterSeekers(seekers: DirectorySeeker[], term: string): DirectorySeeker[] {
  const q = term.trim().toLowerCase();
  if (!q) return seekers;
  return seekers.filter((s) =>
    [s.name, s.headline ?? "", s.location ?? "", s.skills.join(" ")]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
}

export type RankedSeeker = DirectorySeeker & { match: number };
const activityTs = (s: string | null) => (s ? Date.parse(s) : 0);

/**
 * Ranks seekers for an employer: best job-fit first, then most-recently-active
 * as the tiebreaker (so active, well-matched candidates surface first — without
 * letting raw activity bury a strong-but-passive match). When no job is selected
 * (no skills/location), falls back to recency only.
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
