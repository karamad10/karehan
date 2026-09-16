import {
  effectivePlan,
  canFeature,
  activeJobLimit,
  seatLimit,
  hasFeaturedEmployerBadge,
  hasAiResponseManager,
  upgradeTargets,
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
  it("offers both paid tiers to free and only premium to basic", () => {
    expect(upgradeTargets("free")).toEqual(["basic", "premium"]);
    expect(upgradeTargets("basic")).toEqual(["premium"]);
  });

  it("offers nothing above premium", () => {
    expect(upgradeTargets("premium")).toEqual([]);
  });
});
