import { effectivePlan, canFeature, activeJobLimit, PLAN_LIMITS } from "../plans";

describe("effectivePlan", () => {
  it("is pro when trialing or active", () => {
    expect(effectivePlan({ status: "trialing" })).toBe("pro");
    expect(effectivePlan({ status: "active" })).toBe("pro");
  });
  it("is free for any other / missing status", () => {
    expect(effectivePlan({ status: "past_due" })).toBe("free");
    expect(effectivePlan({ status: "canceled" })).toBe("free");
    expect(effectivePlan({ status: "free" })).toBe("free");
    expect(effectivePlan(null)).toBe("free");
    expect(effectivePlan(undefined)).toBe("free");
    expect(effectivePlan({})).toBe("free");
  });
});

describe("limits", () => {
  it("free allows 2 active jobs and no featured", () => {
    expect(activeJobLimit("free")).toBe(2);
    expect(canFeature("free")).toBe(false);
    expect(PLAN_LIMITS.free.maxActiveJobs).toBe(2);
  });
  it("pro is unlimited jobs and featured-allowed", () => {
    expect(activeJobLimit("pro")).toBeNull();
    expect(canFeature("pro")).toBe(true);
    expect(PLAN_LIMITS.pro.maxActiveJobs).toBeNull();
  });
});
