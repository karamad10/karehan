import { estimateMrr, summarizeByStatus, segmentRoles } from "../admin-metrics";

describe("estimateMrr", () => {
  const prices = { monthly: 150, yearly: 1440 };
  it("counts only active+trialing pro subs, by cycle", () => {
    const subs = [
      { status: "active", billing_cycle: "monthly" },
      { status: "trialing", billing_cycle: "monthly" },
      { status: "active", billing_cycle: "yearly" },
      { status: "canceled", billing_cycle: "monthly" },
      { status: "past_due", billing_cycle: "yearly" },
      { status: "free", billing_cycle: null },
    ];
    expect(estimateMrr(subs, prices)).toBe(420);
  });
  it("is 0 with no paying subs", () => {
    expect(estimateMrr([{ status: "free", billing_cycle: null }], prices)).toBe(0);
    expect(estimateMrr([], prices)).toBe(0);
  });
});

describe("summarizeByStatus", () => {
  it("tallies a key across rows", () => {
    const rows = [{ status: "active" }, { status: "active" }, { status: "paused" }];
    expect(summarizeByStatus(rows, "status")).toEqual({ active: 2, paused: 1 });
  });
});

describe("segmentRoles", () => {
  it("maps a segment to the roles it targets", () => {
    expect(segmentRoles("all")).toEqual(["job_seeker", "employer"]);
    expect(segmentRoles("seekers")).toEqual(["job_seeker"]);
    expect(segmentRoles("employers")).toEqual(["employer"]);
  });
});
