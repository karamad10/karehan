import { jobMatchScore } from "../job-match";

describe("jobMatchScore", () => {
  it("returns 0 when the seeker has no skills and no location", () => {
    expect(jobMatchScore({ jobSkillIds: ["a", "b"] })).toBe(0);
  });

  it("scores full skill overlap highly", () => {
    expect(
      jobMatchScore({ jobSkillIds: ["a", "b"], seekerSkillIds: ["a", "b", "c"] }),
    ).toBe(4);
  });

  it("scores partial skill overlap proportionally", () => {
    // 1 of 4 job skills → 1 point, rounded.
    expect(
      jobMatchScore({ jobSkillIds: ["a", "b", "c", "d"], seekerSkillIds: ["a"] }),
    ).toBe(1);
  });

  it("adds a point for a location token match", () => {
    const base = jobMatchScore({ jobSkillIds: ["a", "b"], seekerSkillIds: ["a"] });
    const withLoc = jobMatchScore({
      jobSkillIds: ["a", "b"],
      seekerSkillIds: ["a"],
      jobLocationText: "Riyadh, Saudi Arabia",
      seekerLocation: "Riyadh",
    });
    expect(withLoc).toBe(base + 1);
  });

  it("shows no match unless both the profile and the job list skills", () => {
    expect(jobMatchScore({ jobSkillIds: [], seekerSkillIds: ["a"] })).toBe(0);
    expect(
      jobMatchScore({ jobSkillIds: ["a"], seekerLocation: "Riyadh", jobLocationText: "Riyadh, Saudi Arabia" }),
    ).toBe(0);
  });

  it("never exceeds 5", () => {
    expect(
      jobMatchScore({
        jobSkillIds: ["a"],
        seekerSkillIds: ["a"],
        jobLocationText: "Dubai",
        seekerLocation: "Dubai",
      }),
    ).toBeLessThanOrEqual(5);
  });
});
