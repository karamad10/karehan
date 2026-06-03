import { statusMeta, APPLICATION_STATUSES } from "../application-status";
it("lists the five statuses", () => { expect(APPLICATION_STATUSES).toEqual(["submitted","under_review","shortlisted","rejected","hired"]); });
it("maps status to a label + variant", () => {
  expect(statusMeta("submitted").label).toBe("Submitted");
  expect(statusMeta("under_review").label).toBe("Under review");
  expect(statusMeta("hired").variant).toBe("hired");
  expect(statusMeta("rejected").label).toBe("Not selected");
});
