import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CREDIT_TYPES, CREDIT_PERIODS, creditFraction, creditsRemaining, hasCredits, creditLabel,
  creditTone, crossedThreshold, isUnlimited, creditCeiling, creditPeriodOf,
  TOPUP_PACKS, topupPack, topupPackLabel,
  AI_FEATURE_COST, AI_FEATURES,
} from "../credits";

it("covers every metered balance in the bundle spec", () => {
  expect(CREDIT_TYPES).toEqual([
    "job", "cv_search", "cv_view", "cv_summary", "outreach_email", "ai", "assessment",
  ]);
  for (const t of CREDIT_TYPES) expect(creditLabel(t).length).toBeGreaterThan(0);
});

/**
 * The reset cadence is the thing most likely to be "simplified" back to a single
 * global period by someone tidying up later. It cannot be: the spec meters CV
 * search monthly ("2,000 per month") but meters job postings, CV views and
 * outreach emails across the whole 12-month term.
 */
it("meters search monthly and the annual pools per term", () => {
  expect(CREDIT_PERIODS.cv_search).toBe("month");
  expect(CREDIT_PERIODS.cv_summary).toBe("month");
  expect(CREDIT_PERIODS.ai).toBe("month");
  expect(CREDIT_PERIODS.job).toBe("year");
  expect(CREDIT_PERIODS.cv_view).toBe("year");
  expect(CREDIT_PERIODS.outreach_email).toBe("year");
});

it("maps each gauge to a semantic tone rather than the spec's literal colour", () => {
  // Job credits were `accent` (the spec's gold) until the rebrand reserved
  // accent for Featured/Premium only — a gauge is not a promotion. They read as
  // the deeper brand tone now, which is why this assertion changed and the
  // CreditTone union no longer contains "accent" at all.
  expect(creditTone("job")).toBe("primaryDeep");   // spec: gold
  expect(creditTone("cv_search")).toBe("success"); // spec: emerald
  expect(creditTone("ai")).toBe("primary");        // spec: purple
  expect(creditTone("assessment")).toBe("slate");  // spec: blue
});

it("computes the gauge fraction from used/total", () => {
  expect(creditFraction({ used: 12, total: 20 })).toBeCloseTo(0.6);
  expect(creditFraction({ used: 450, total: 1000 })).toBeCloseTo(0.45);
  expect(creditFraction({ used: 0, total: 100 })).toBe(0);
  expect(creditFraction({ used: 100, total: 100 })).toBe(1);
});

it("clamps an over-spent balance instead of overdrawing the arc", () => {
  expect(creditFraction({ used: 130, total: 100 })).toBe(1);
  expect(creditsRemaining({ used: 130, total: 100 })).toBe(0);
});

it("treats a zero allowance as full, never dividing by zero", () => {
  expect(creditFraction({ used: 0, total: 0 })).toBe(0);
  expect(creditFraction({ used: 3, total: 0 })).toBe(1);
  expect(Number.isNaN(creditFraction({ used: 0, total: 0 }))).toBe(false);
});

it("gates spending on the remaining balance", () => {
  expect(hasCredits({ used: 98, total: 100 }, 2)).toBe(true);
  expect(hasCredits({ used: 99, total: 100 }, 2)).toBe(false);
  expect(hasCredits(undefined)).toBe(false);
});

/**
 * null total = unlimited (Premium CV search / CV summary); 0 = a hard zero (how
 * free is denied assessments). Conflating the two either gives Premium away or
 * locks Premium users out of what they paid for, so every helper is pinned.
 */
describe("unlimited balances", () => {
  it("is distinct from a zero allowance", () => {
    expect(isUnlimited({ total: null })).toBe(true);
    expect(isUnlimited({ total: 0 })).toBe(false);
    expect(isUnlimited(undefined)).toBe(false);
  });

  it("never fills the arc and never runs out", () => {
    expect(creditFraction({ used: 0, total: null })).toBe(0);
    expect(creditFraction({ used: 999_999, total: null })).toBe(0);
    expect(creditsRemaining({ used: 999_999, total: null })).toBe(Infinity);
    expect(hasCredits({ used: 999_999, total: null }, 5_000)).toBe(true);
  });
});

describe("crossedThreshold", () => {
  it("fires once when 80% is passed", () => {
    expect(crossedThreshold({ used: 79, total: 100 }, { used: 80, total: 100 })).toBe(0.8);
    expect(crossedThreshold({ used: 80, total: 100 }, { used: 85, total: 100 })).toBeNull();
  });

  it("fires once when the allowance is exhausted", () => {
    expect(crossedThreshold({ used: 95, total: 100 }, { used: 100, total: 100 })).toBe(1);
  });

  it("reports only the highest threshold when a single spend clears both", () => {
    // Jumping 70 -> 100 should say "you're out", not "you're getting low".
    expect(crossedThreshold({ used: 70, total: 100 }, { used: 100, total: 100 })).toBe(1);
  });

  it("stays quiet below the first threshold and for unlimited balances", () => {
    expect(crossedThreshold({ used: 10, total: 100 }, { used: 20, total: 100 })).toBeNull();
    expect(crossedThreshold({ used: 0, total: null }, { used: 9_999, total: null })).toBeNull();
  });
});

/**
 * The type list exists in three places — here, the SQL check constraints, and
 * the consume_credit() guard. A type added to one and not the others fails at
 * runtime with "unknown credit type", so read the migration rather than
 * restating it.
 */
it("matches the credit types the database will accept", () => {
  const sql = readFileSync(
    join(__dirname, "../../../../supabase/migrations/20260916100100_subscription_bundles.sql"),
    "utf8",
  );
  const constraints = [...sql.matchAll(/credit_type in \(([^)]*)\)/g)].map((m) =>
    (m[1] ?? "").split(",").map((s) => s.trim().replace(/^'|'$/g, "")).sort(),
  );
  expect(constraints.length).toBeGreaterThan(0);
  for (const types of constraints) {
    expect(types).toEqual([...CREDIT_TYPES].sort());
  }
});

it("prices every AI feature so the confirm step can always show a cost", () => {
  for (const f of AI_FEATURES) expect(AI_FEATURE_COST[f]).toBeGreaterThan(0);
});

/**
 * The cost table and the edge function that actually charges must agree.
 *
 * They silently disagreed: `candidate_ranking` sat here priced at 5 credits and
 * labelled like a generator, while `ai-recruiter-assist` deliberately had no
 * dispatch case for it — so following the pattern would have shipped a 400.
 * Ranking is free: it is the weekly TalentAI matching pipeline (`ai-run-match`).
 *
 * This reads the function's own COST table rather than restating it, so the two
 * cannot drift apart again without a red test.
 */
it("prices exactly the features the edge function is able to charge for", () => {
  const source = readFileSync(
    join(__dirname, "../../../../supabase/functions/ai-recruiter-assist/index.ts"),
    "utf8",
  );
  const body = source.match(/const COST: Record<string, number> = \{([^}]*)\}/)?.[1];
  expect(body).toBeDefined();

  const charged = [...(body ?? "").matchAll(/^\s*(\w+):/gm)].map((m) => m[1]).sort();
  expect(charged).toEqual([...AI_FEATURES].sort());
});

it("keeps candidate ranking out of the paid generators — it is the free matching pipeline", () => {
  expect(AI_FEATURES).not.toContain("candidate_ranking");
  expect(AI_FEATURE_COST).not.toHaveProperty("candidate_ranking");
});

describe("rollover and top-ups", () => {
  const base = { credit_type: "cv_search" as const, used: 0, total: 20 };

  /**
   * Carried allowance and purchased top-ups are spendable, so they are part of
   * the ceiling. Measuring against `total` alone would refuse a search the
   * recruiter had just paid for.
   */
  it("count toward what can be spent", () => {
    expect(creditCeiling(base)).toBe(20);
    expect(creditCeiling({ ...base, carried: 12 })).toBe(32);
    expect(creditCeiling({ ...base, carried: 12, purchased: 25 })).toBe(57);
    expect(creditsRemaining({ ...base, used: 18, carried: 12, purchased: 25 })).toBe(39);
    expect(hasCredits({ ...base, used: 20, purchased: 25 })).toBe(true);
    expect(hasCredits({ ...base, used: 20 })).toBe(false);
  });

  it("leave unlimited unlimited", () => {
    expect(creditCeiling({ ...base, total: null, purchased: 25 })).toBeNull();
    expect(creditsRemaining({ ...base, total: null, purchased: 25 })).toBe(Infinity);
  });

  // The gauge and the 80/100% warnings measure the same ceiling a spend does,
  // or a recruiter with a top-up would be told they were out while they were not.
  it("are reflected in the gauge and the warnings", () => {
    expect(creditFraction({ ...base, used: 20, purchased: 20 })).toBe(0.5);
    expect(crossedThreshold(
      { ...base, used: 15, purchased: 20 },
      { ...base, used: 33, purchased: 20 },
    )).toBe(0.8);
    expect(crossedThreshold(
      { ...base, used: 15 },
      { ...base, used: 20 },
    )).toBe(1);
  });
});

describe("credit period", () => {
  // The period is stored per (plan, credit_type): the solo tiers meter CV
  // downloads monthly where the company bundles meter them across the term.
  it("is read off the balance's own window, not the static map", () => {
    expect(creditPeriodOf({
      credit_type: "cv_view",
      period_start: "2026-09-01T00:00:00Z",
      period_end: "2026-10-01T00:00:00Z",
    })).toBe("month");
    expect(creditPeriodOf({
      credit_type: "cv_view",
      period_start: "2026-09-01T00:00:00Z",
      period_end: "2027-09-01T00:00:00Z",
    })).toBe("year");
  });

  it("falls back to the type's default when there is no window yet", () => {
    expect(creditPeriodOf({ credit_type: "cv_view", period_start: null, period_end: null })).toBe("year");
    expect(creditPeriodOf({ credit_type: "cv_search", period_start: null, period_end: null })).toBe("month");
  });
});

describe("top-up packs", () => {
  it("name a real credit type and a positive amount", () => {
    for (const pack of TOPUP_PACKS) {
      expect(CREDIT_TYPES).toContain(pack.creditType);
      expect(pack.amount).toBeGreaterThan(0);
      expect(topupPackLabel(pack)).toContain(String(pack.amount));
    }
    expect(topupPack("search_25")?.creditType).toBe("cv_search");
    expect(topupPack("nope")).toBeUndefined();
  });
});
