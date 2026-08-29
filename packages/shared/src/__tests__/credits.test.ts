import {
  CREDIT_TYPES, creditFraction, creditsRemaining, hasCredits, creditLabel, creditTone,
  AI_FEATURE_COST, AI_FEATURES,
} from "../credits";

it("covers the spec's four credit types", () => {
  expect(CREDIT_TYPES).toEqual(["job", "cv_search", "ai", "assessment"]);
  expect(CREDIT_TYPES.map(creditLabel)).toEqual([
    "Job Credits", "CV Search Credits", "AI Credits", "Assessment Credits",
  ]);
});

it("maps each gauge to a semantic tone rather than the spec's literal colour", () => {
  expect(creditTone("job")).toBe("accent");       // spec: gold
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

it("prices every AI feature so the confirm step can always show a cost", () => {
  for (const f of AI_FEATURES) expect(AI_FEATURE_COST[f]).toBeGreaterThan(0);
});
