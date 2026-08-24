import { computeCompleteness, pendingSections } from "../completeness";
const empty = { hasPhoto:false, hasHeadline:false, hasBio:false, experienceCount:0, educationCount:0, skillCount:0, hasCv:false };
it("is 0 for an empty profile", () => { expect(computeCompleteness(empty)).toBe(0); });
it("is 100 for a fully filled profile", () => {
  expect(computeCompleteness({ hasPhoto:true, hasHeadline:true, hasBio:true, experienceCount:2, educationCount:1, skillCount:5, hasCv:true })).toBe(100);
});
it("requires 3 skills for the skills weight", () => {
  expect(computeCompleteness({ ...empty, skillCount:2 })).toBe(0);
  expect(computeCompleteness({ ...empty, skillCount:3 })).toBe(15);
});
it("awards experience for >=1 entry", () => { expect(computeCompleteness({ ...empty, experienceCount:1 })).toBe(20); });
it("lists pending sections highest-impact first", () => {
  const pending = pendingSections(empty);
  expect(pending[0]?.key).toBe("experience"); // 20 pts, the biggest
  expect(pending.map((p) => p.points)).toEqual([...pending.map((p) => p.points)].sort((a, b) => b - a));
});
it("returns no pending sections for a complete profile", () => {
  expect(pendingSections({ hasPhoto:true, hasHeadline:true, hasBio:true, experienceCount:1, educationCount:1, skillCount:3, hasCv:true })).toEqual([]);
});
