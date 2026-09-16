import { estimateMrr, countByTier, summarizeByStatus, segmentRoles, bucketByDay, trendDelta, topCounts, sumBuckets } from "../admin-metrics";

const NOW = new Date("2026-06-25T12:00:00Z").getTime();
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("bucketByDay", () => {
  it("returns a dense, zero-filled series of the requested length", () => {
    const b = bucketByDay([], 7, NOW);
    expect(b).toHaveLength(7);
    expect(b.every((x) => x.count === 0)).toBe(true);
    expect(b[6]!.date).toBe("2026-06-25");
  });
  it("counts rows on their day and ignores out-of-window rows", () => {
    const rows = [{ created_at: daysAgo(0) }, { created_at: daysAgo(0) }, { created_at: daysAgo(2) }, { created_at: daysAgo(99) }];
    const b = bucketByDay(rows, 7, NOW);
    expect(b[6]!.count).toBe(2);
    expect(b[4]!.count).toBe(1);
    expect(sumBuckets(b)).toBe(3);
  });
});

describe("trendDelta", () => {
  it("computes up/down/flat with magnitude", () => {
    expect(trendDelta(120, 100)).toEqual({ pct: 20, dir: "up" });
    expect(trendDelta(80, 100)).toEqual({ pct: 20, dir: "down" });
    expect(trendDelta(100, 100)).toEqual({ pct: 0, dir: "flat" });
  });
  it("handles a zero baseline", () => {
    expect(trendDelta(5, 0)).toEqual({ pct: 100, dir: "up" });
    expect(trendDelta(0, 0)).toEqual({ pct: 0, dir: "flat" });
  });
});

describe("topCounts", () => {
  it("ranks values descending with a fallback for blanks", () => {
    const rows = [{ c: "Eng" }, { c: "Eng" }, { c: "Sales" }, { c: null }];
    expect(topCounts(rows, "c", 2)).toEqual([
      { label: "Eng", count: 2 },
      { label: "Sales", count: 1 },
    ]);
    expect(topCounts(rows, "c", 5).find((x) => x.label === "Uncategorized")?.count).toBe(1);
  });
});

describe("estimateMrr", () => {
  const prices = { monthly: 150, yearly: 1440 };
  it("counts only active+trialing paid subs, by cycle", () => {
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

  it("prices each tier separately when per-tier prices are given", () => {
    // The whole point: two tiers at one price is not an approximation, it is a
    // wrong number for every account on the other tier.
    const tiers = {
      basic: { monthly: 100, yearly: 1200 },
      premium: { monthly: 300, yearly: 3600 },
    };
    const subs = [
      { status: "active", billing_cycle: "monthly", plan: "basic" },
      { status: "active", billing_cycle: "monthly", plan: "premium" },
      { status: "active", billing_cycle: "yearly", plan: "premium" },
    ];
    expect(estimateMrr(subs, tiers)).toBe(100 + 300 + 3600 / 12);
  });

  it("treats the legacy pro tier as premium", () => {
    const tiers = {
      basic: { monthly: 100, yearly: 1200 },
      premium: { monthly: 300, yearly: 3600 },
    };
    expect(estimateMrr([{ status: "active", billing_cycle: "monthly", plan: "pro" }], tiers)).toBe(300);
  });
});

describe("countByTier", () => {
  it("splits paying subscriptions by tier and ignores the rest", () => {
    const subs = [
      { status: "active", plan: "basic" },
      { status: "trialing", plan: "basic" },
      { status: "active", plan: "premium" },
      { status: "canceled", plan: "premium" },
      { status: "free", plan: "free" },
    ];
    expect(countByTier(subs)).toEqual({ basic: 2, premium: 1, total: 3 });
  });

  it("counts a legacy pro row as premium", () => {
    expect(countByTier([{ status: "active", plan: "pro" }])).toEqual({
      basic: 0, premium: 1, total: 1,
    });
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
