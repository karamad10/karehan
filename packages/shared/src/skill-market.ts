/**
 * Skill supply-and-demand, computed from records both sides of the marketplace
 * already publish.
 *
 * The TalentAI tab used to show the matcher's output and nothing else, which
 * made it a list you either agreed with or didn't. This is the other half: what
 * the market is actually asking for, and how well the viewer answers it.
 *
 * It is the same computation read from either end.
 *
 *   Seeker   — demand is every live job's skill list, supply is their own one
 *              profile. "React appears in 38% of open roles; you don't list it."
 *   Employer — demand is their own open roles' skill lists, supply is the
 *              candidate directory. "You require SAP on 3 roles; 4 candidates
 *              have it." Scarcity, i.e. which requirement is costing them the
 *              pipeline.
 *
 * Pure and deterministic: the caller fetches, this ranks. No network, no
 * platform types, so both apps and the tests share one implementation.
 */

/** One skill, with how much it is asked for and how well it is answered. */
export type SkillMarketRow = {
  /** Display form — the most common casing seen on the demand side. */
  skill: string;
  /** Demand-side records listing it (jobs asking for it). */
  demandCount: number;
  /** Share of the demand sample listing it, 0–1. */
  demandShare: number;
  /** Supply-side records listing it (candidates having it; 0 or 1 for a seeker). */
  supplyCount: number;
  /** Whether the supply side covers it at all. */
  covered: boolean;
  /**
   * Supply per unit of demand. Below 1 means more roles want it than people
   * offer it. `null` when there is no supply sample to judge against.
   */
  ratio: number | null;
};

export type SkillMarket = {
  /** Demand records analysed. 0 means there was nothing to read. */
  demandSample: number;
  /** Supply records analysed. */
  supplySample: number;
  /** Every skill seen on the demand side, most-demanded first. */
  rows: SkillMarketRow[];
  /** The `topCount` most-demanded skills. */
  top: SkillMarketRow[];
  /** Of `top`, the ones the supply side does not cover — the gaps. */
  gaps: SkillMarketRow[];
  /** How many of `top` are covered. */
  coveredTop: number;
  /**
   * Demand-weighted coverage, 0–1: of all the asking in the sample, how much is
   * answered. Weighted rather than a plain count so covering one skill that 40
   * roles want beats covering four that one role wants.
   */
  coverage: number;
};

/** Case- and whitespace-insensitive identity for a skill name. */
function normalize(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, " ");
}

type Tally = { display: Map<string, number>; count: number };

/**
 * Count skills across records, one vote per record.
 *
 * Per *record*, not per mention: a job listing "React" twice still wants React
 * once, and counting mentions would let one sloppily tagged job distort the
 * ranking for everyone.
 */
function tally(records: readonly (readonly string[] | null | undefined)[]): Map<string, Tally> {
  const out = new Map<string, Tally>();
  for (const record of records) {
    const seen = new Set<string>();
    for (const raw of record ?? []) {
      if (typeof raw !== "string") continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = normalize(trimmed);
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = out.get(key) ?? { display: new Map(), count: 0 };
      entry.count += 1;
      entry.display.set(trimmed, (entry.display.get(trimmed) ?? 0) + 1);
      out.set(key, entry);
    }
  }
  return out;
}

/** The casing most people wrote, so the UI shows "React" and not "react". */
function commonestDisplay(entry: Tally): string {
  let best = "";
  let bestCount = -1;
  for (const [display, count] of entry.display) {
    if (count > bestCount) {
      best = display;
      bestCount = count;
    }
  }
  return best;
}

export function computeSkillMarket(input: {
  /** Skill lists from the demand side — one entry per job. */
  demand: readonly (readonly string[] | null | undefined)[];
  /** Skill lists from the supply side — one entry per candidate (or the single viewer). */
  supply: readonly (readonly string[] | null | undefined)[];
  /** How many of the most-demanded skills to call "top". Default 8. */
  topCount?: number;
}): SkillMarket {
  const topCount = input.topCount ?? 8;
  const demandTally = tally(input.demand);
  const supplyTally = tally(input.supply);
  const demandSample = input.demand.length;
  const supplySample = input.supply.length;

  const rows: SkillMarketRow[] = [...demandTally.entries()]
    .map(([key, entry]) => {
      const supplyCount = supplyTally.get(key)?.count ?? 0;
      return {
        skill: commonestDisplay(entry),
        demandCount: entry.count,
        demandShare: demandSample ? entry.count / demandSample : 0,
        supplyCount,
        covered: supplyCount > 0,
        ratio: supplySample ? supplyCount / entry.count : null,
      };
    })
    // Most-demanded first; ties broken alphabetically so the order is stable
    // across refetches rather than following Map insertion order.
    .sort((a, b) => b.demandCount - a.demandCount || a.skill.localeCompare(b.skill));

  const top = rows.slice(0, topCount);
  const totalDemand = rows.reduce((sum, r) => sum + r.demandCount, 0);
  const coveredDemand = rows.reduce((sum, r) => (r.covered ? sum + r.demandCount : sum), 0);

  return {
    demandSample,
    supplySample,
    rows,
    top,
    gaps: top.filter((r) => !r.covered),
    coveredTop: top.filter((r) => r.covered).length,
    coverage: totalDemand ? coveredDemand / totalDemand : 0,
  };
}

/**
 * The scarcest of the skills being asked for — lowest supply per unit of demand
 * first, and only where there is demand worth reporting.
 *
 * This is the employer's read: the requirement most likely to be why a role is
 * not filling. Returns nothing when there is no supply sample, because "no
 * candidates have it" and "we didn't look" must not render the same.
 */
export function scarcestSkills(market: SkillMarket, limit = 5): SkillMarketRow[] {
  if (!market.supplySample) return [];
  return [...market.rows]
    .filter((r) => r.ratio !== null)
    .sort((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0) || b.demandCount - a.demandCount)
    .slice(0, limit);
}
