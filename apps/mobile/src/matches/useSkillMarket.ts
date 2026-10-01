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
 * Both sides sample rather than aggregate. A recent sample of a few hundred
 * rows is enough to rank skills reliably — the whole readout is "what is being
 * asked for, roughly, right now" — and the screen says what it looked at so the
 * number is never presented as a census.
 *
 * The sample comes from one `skill_market_sample` RPC rather than two PostgREST
 * selects. The old employer query embedded `job_seeker_skills(skills(name))`
 * across 300 candidates, and the `skills` SELECT policy is a three-table
 * correlated EXISTS, so Postgres re-evaluated it per skill row: 159,714 inner
 * scans, **10.8 seconds**, against an 8-second statement timeout. The card was
 * not flaky, it could never succeed — which is exactly what the employer saw.
 * The same sample now comes back in ~32ms.
 *
 * `computeSkillMarket` still does the counting: it is pure, unit-tested, and
 * the RPC deliberately returns the same per-record shape it already took.
 */

const SAMPLE_JOBS = 200;
const SAMPLE_CANDIDATES = 300;

/** The RPC returns skill names grouped per record — nothing identifying. */
type Sample = { demand: (string[] | null)[]; supply: (string[] | null)[] };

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
      const { data, error } = await supabase.rpc("skill_market_sample", {
        p_audience: audience,
        // Ignored by the seeker branch, which only ever reads the caller.
        // Omitted rather than null there: the parameter defaults to null.
        p_employer: audience === "employer" ? orgId! : undefined,
        p_job_limit: SAMPLE_JOBS,
        p_candidate_limit: SAMPLE_CANDIDATES,
      });
      if (error) throw error;
      const sample = (data ?? { demand: [], supply: [] }) as Sample;
      const market = computeSkillMarket({
        demand: sample.demand ?? [],
        supply: sample.supply ?? [],
      });
      // Scarcity is the employer's read of the same numbers: which requirement
      // the pool cannot answer. It means nothing against a supply sample of one.
      return { market, scarce: audience === "employer" ? scarcestSkills(market, 5) : [] };
    },
  });
}
