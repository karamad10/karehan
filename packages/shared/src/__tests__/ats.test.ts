import { ATS_STAGES, buildFunnel, stageOf, stageStatuses, stageLabel } from "../ats";
import type { ApplicationStatus } from "../application-status";

it("exposes the spec's five stages in funnel order", () => {
  expect(ATS_STAGES).toEqual(["applied", "screening", "interview", "offer", "hired"]);
  expect(ATS_STAGES.map(stageLabel)).toEqual(["Applied", "Screening", "Interview", "Offer", "Hired"]);
});

it("folds the legacy `shortlisted` status into Screening", () => {
  expect(stageOf("shortlisted")).toBe("screening");
  expect(stageStatuses("screening")).toEqual(["under_review", "shortlisted"]);
});

it("treats `rejected` as off-funnel rather than a stage", () => {
  expect(stageOf("rejected")).toBeNull();
});

it("counts each status into exactly one bubble", () => {
  const statuses: ApplicationStatus[] = [
    "submitted", "submitted", "under_review", "shortlisted", "interview", "offer", "hired",
  ];
  expect(buildFunnel(statuses)).toEqual({
    applied: 2, screening: 2, interview: 1, offer: 1, hired: 1,
  });
});

it("excludes rejected applications from every bubble", () => {
  const funnel = buildFunnel(["submitted", "rejected", "rejected"]);
  expect(funnel).toEqual({ applied: 1, screening: 0, interview: 0, offer: 0, hired: 0 });
  expect(Object.values(funnel).reduce((a, b) => a + b, 0)).toBe(1);
});

it("returns an all-zero funnel for no applications", () => {
  expect(buildFunnel([])).toEqual({ applied: 0, screening: 0, interview: 0, offer: 0, hired: 0 });
});
