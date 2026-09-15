import { useQuery } from "@tanstack/react-query";
import {
  computeSkillMarket,
  scarcestSkills,
  type MatchAudience,
  type SkillMarket,
} from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { useOrganization } from "../employer/useOrganization";

/**
 * Supply and demand for skills, read from whichever end of the marketplace the
 * viewer is standing at.
 *
 * Both sides sample rather than aggregate. There is no materialised view for
 * this, and a `count(*) group by skill` over every job and every candidate is
 * not something to put behind a tab that opens on a tap. A recent sample of a
 * few hundred rows is enough to rank skills reliably — the whole readout is
 * "what is being asked for, roughly, right now" — and the screen says what it
 * looked at so the number is never presented as a census.
 */

const SAMPLE_JOBS = 200;
const SAMPLE_CANDIDATES = 300;

const today = () => new Date().toISOString().slice(0, 10);

function skillNames(rows: { skills: { name: string } | null }[] | null | undefined): string[] {
  return (rows ?? []).map((r) => r.skills?.name).filter((n): n is string => !!n);
}

export type SkillMarketResult = {
  market: SkillMarket;
  /** Employer only: the requirements least answered by the candidate pool. */
  scarce: ReturnType<typeof scarcestSkills>;
};

export function useSkillMarket(audience: MatchAudience) {
  const { userId } = useAuth();
  const { organizationId } = useOrganization();
  const uid = userId ?? undefined;
  // Jobs belong to the organisation, not the person who posted them, so an
  // invited colleague reads the same roles as the owner.
  const orgId = organizationId ?? undefined;

  return useQuery<SkillMarketResult>({
    queryKey: ["skill-market", audience, uid, orgId],
    enabled: !!uid && (audience === "seeker" || !!orgId),
    // The shape of a job market does not change minute to minute, and this is
    // the most expensive read on the screen.
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    queryFn: async () => {
      if (audience === "seeker") {
        // Demand: what live jobs ask for. Supply: this one seeker.
        const [{ data: jobs, error }, { data: mine }] = await Promise.all([
          supabase
            .from("jobs")
            .select("id, job_skills(skills(name))")
            .eq("status", "active")
            .gte("application_deadline", today())
            .order("created_at", { ascending: false })
            .limit(SAMPLE_JOBS),
          supabase.from("job_seeker_skills").select("skills(name)").eq("profile_id", uid!),
        ]);
        if (error) throw error;
        const market = computeSkillMarket({
          demand: (jobs ?? []).map((j: any) => skillNames(j.job_skills)),
          supply: [skillNames(mine as any)],
        });
        return { market, scarce: [] };
      }

      // Employer: demand is their own open roles, supply is the candidate pool.
      // Their roles are the point — "the market wants React" is not actionable
      // to someone hiring warehouse supervisors, but "you require SAP and four
      // people have it" tells them why the role is not filling.
      const [{ data: jobs, error }, { data: candidates }] = await Promise.all([
        supabase
          .from("jobs")
          .select("id, job_skills(skills(name))")
          .eq("employer_id", orgId!)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(SAMPLE_JOBS),
        supabase
          .from("job_seeker_profiles")
          .select("profile_id, job_seeker_skills(skills(name))")
          .limit(SAMPLE_CANDIDATES),
      ]);
      if (error) throw error;
      const market = computeSkillMarket({
        demand: (jobs ?? []).map((j: any) => skillNames(j.job_skills)),
        supply: (candidates ?? []).map((c: any) => skillNames(c.job_seeker_skills)),
      });
      return { market, scarce: scarcestSkills(market, 5) };
    },
  });
}
