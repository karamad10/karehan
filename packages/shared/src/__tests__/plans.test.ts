import {
  effectivePlan,
  canFeature,
  activeJobLimit,
  seatLimit,
  hasFeaturedEmployerBadge,
  hasAiResponseManager,
  upgradeTargets,
  downgradeTargets,
  canPostJobs,
  rolloverMonths,
  isSoloPlan,
  planFamily,
  plansFor,
  SOLO_PLANS,
  PLAN_LIMITS,
} from "../plans";

describe("effectivePlan", () => {
  it("returns the purchased tier while the subscription is live", () => {
    expect(effectivePlan({ status: "active", plan: "basic" })).toBe("basic");
    expect(effectivePlan({ status: "trialing", plan: "basic" })).toBe("basic");
    expect(effectivePlan({ status: "active", plan: "premium" })).toBe("premium");
    expect(effectivePlan({ status: "trialing", plan: "premium" })).toBe("premium");
  });

  it("is free for any other / missing status, whatever tier was bought", () => {
    expect(effectivePlan({ status: "past_due", plan: "premium" })).toBe("free");
    expect(effectivePlan({ status: "canceled", plan: "basic" })).toBe("free");
    expect(effectivePlan({ status: "free", plan: "free" })).toBe("free");
    expect(effectivePlan(null)).toBe("free");
    expect(effectivePlan(undefined)).toBe("free");
    expect(effectivePlan({})).toBe("free");
  });

  it("does not infer a tier from a live status alone", () => {
    // The whole point of the bundle split: "active" says the subscription is
    // live, not which of the two paid tiers it bought. An unknown tier must
    // fall back to free rather than silently granting the higher one.
    expect(effectivePlan({ status: "active" })).toBe("free");
    expect(effectivePlan({ status: "active", plan: null })).toBe("free");
    expect(effectivePlan({ status: "active", plan: "enterprise" })).toBe("free");
  });

  it("maps the legacy pro tier to premium, not basic", () => {
    // Pro carried unlimited active jobs and featured listings. Landing it on
    // basic would strip capabilities from an account that already had them.
    expect(effectivePlan({ status: "active", plan: "pro" })).toBe("premium");
    expect(effectivePlan({ status: "canceled", plan: "pro" })).toBe("free");
  });
});

describe("limits", () => {
  it("free allows 2 active jobs, one seat and no featuring", () => {
    expect(activeJobLimit("free")).toBe(2);
    expect(canFeature("free")).toBe(false);
    expect(seatLimit("free")).toBe(1);
    expect(PLAN_LIMITS.free.maxActiveJobs).toBe(2);
  });

  it("basic lifts the job cap and gives 2 seats but stays non-featured", () => {
    // Bundle spec 1.2: Basic is "standard listing visibility
    // (non-featured/non-boosted)".
    expect(activeJobLimit("basic")).toBeNull();
    expect(canFeature("basic")).toBe(false);
    expect(hasFeaturedEmployerBadge("basic")).toBe(false);
    expect(hasAiResponseManager("basic")).toBe(false);
    expect(seatLimit("basic")).toBe(2);
  });

  it("premium unlocks featuring, the employer badge and the response manager", () => {
    expect(activeJobLimit("premium")).toBeNull();
    expect(canFeature("premium")).toBe(true);
    expect(hasFeaturedEmployerBadge("premium")).toBe(true);
    expect(hasAiResponseManager("premium")).toBe(true);
    expect(seatLimit("premium")).toBe(4);
  });

  it("seats only ever increase with the tier", () => {
    expect(seatLimit("free")).toBeLessThan(seatLimit("basic"));
    expect(seatLimit("basic")).toBeLessThan(seatLimit("premium"));
  });
});

describe("upgradeTargets", () => {
  it("offers the three packages, and only upwards", () => {
    expect(upgradeTargets("free")).toEqual(["starter", "professional", "business"]);
    expect(upgradeTargets("starter")).toEqual(["professional", "business"]);
    expect(upgradeTargets("professional")).toEqual(["business"]);
    expect(upgradeTargets("business")).toEqual([]);
  });

  it("lets a monthly package go down, but not one paid for the year", () => {
    expect(downgradeTargets("business", null)).toEqual(["starter", "professional"]);
    expect(downgradeTargets("professional", null)).toEqual(["starter"]);
    expect(downgradeTargets("business", "upfront")).toEqual([]);
  });

  it("moves the retired plans nowhere", () => {
    expect(upgradeTargets("basic")).toEqual([]);
    expect(upgradeTargets("premium")).toEqual([]);
  });
});

describe("individual recruiter tiers", () => {
  it("are search-and-unlock only, with a single seat", () => {
    for (const plan of SOLO_PLANS) {
      expect(canPostJobs(plan)).toBe(false);
      expect(seatLimit(plan)).toBe(1);
      expect(canFeature(plan)).toBe(false);
      expect(hasFeaturedEmployerBadge(plan)).toBe(false);
      expect(hasAiResponseManager(plan)).toBe(false);
    }
    // Everything the company bundles sell stays postable.
    for (const plan of ["free", "basic", "premium"] as const) {
      expect(canPostJobs(plan)).toBe(true);
    }
  });

  // "Starter: no rollover. Growth and Pro: one month." No company bundle rolls
  // over at all — the bundle spec says unused credits do not carry.
  it("carry unused allowance only on Growth and Pro", () => {
    expect(rolloverMonths("solo_starter")).toBe(0);
    expect(rolloverMonths("solo_growth")).toBe(1);
    expect(rolloverMonths("solo_pro")).toBe(1);
    for (const plan of ["free", "basic", "premium"] as const) {
      expect(rolloverMonths(plan)).toBe(0);
    }
  });

  /**
   * The two families are different products. Offering a solo recruiter a
   * company bundle as an "upgrade" would silently sell them four seats and a
   * 12-month commitment they never asked for.
   */
  it("never appear in a company plan's move list, or vice versa", () => {
    for (const plan of ["free", "starter", "professional", "business", "basic", "premium"] as const) {
      for (const target of [...upgradeTargets(plan), ...downgradeTargets(plan)]) expect(isSoloPlan(target)).toBe(false);
    }
    for (const plan of SOLO_PLANS) {
      for (const target of [...upgradeTargets(plan), ...downgradeTargets(plan)]) {
        expect(isSoloPlan(target)).toBe(true);
      }
    }
  });

  // Monthly billing with proration, so both directions are open mid-cycle —
  // unlike the bundles, where the 12-month term is a commitment.
  it("can be downgraded mid-cycle", () => {
    expect(downgradeTargets("solo_pro")).toEqual(["solo_starter", "solo_growth"]);
    expect(downgradeTargets("solo_growth")).toEqual(["solo_starter"]);
    expect(downgradeTargets("solo_starter")).toEqual([]);
  });

  it("are the only tiers an individual account is offered", () => {
    expect(plansFor("individual")).toEqual([...SOLO_PLANS]);
    expect(plansFor("company")).toEqual(["free", "starter", "professional", "business"]);
  });

  it("survive a round trip through effectivePlan", () => {
    expect(effectivePlan({ status: "active", plan: "solo_growth" })).toBe("solo_growth");
    expect(effectivePlan({ status: "canceled", plan: "solo_growth" })).toBe("free");
    expect(planFamily("solo_growth")).toBe("solo");
    expect(planFamily("premium")).toBe("company");
  });
});
