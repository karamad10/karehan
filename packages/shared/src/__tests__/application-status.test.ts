import { statusMeta, APPLICATION_STATUSES } from "../application-status";
it("lists the seven statuses, funnel order then terminal", () => {
  expect(APPLICATION_STATUSES).toEqual([
    "submitted", "under_review", "shortlisted", "interview", "offer", "rejected", "hired",
  ]);
});
it("maps status to a label + variant", () => {
  expect(statusMeta("submitted").label).toBe("Submitted");
  expect(statusMeta("under_review").label).toBe("Under review");
  expect(statusMeta("interview").variant).toBe("interview");
  expect(statusMeta("offer").label).toBe("Offer");
  expect(statusMeta("hired").variant).toBe("hired");
  expect(statusMeta("rejected").label).toBe("Not selected");
});
