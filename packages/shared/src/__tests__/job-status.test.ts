import { isExpired, isVisibleToSeekers } from "../job-status";
it("isExpired is true only for past deadlines", () => {
  expect(isExpired("2000-01-01")).toBe(true);
  expect(isExpired("2999-01-01")).toBe(false);
  expect(isExpired(null)).toBe(false);
});
it("isVisibleToSeekers requires active + not expired", () => {
  expect(isVisibleToSeekers({ status: "active", application_deadline: "2999-01-01" })).toBe(true);
  expect(isVisibleToSeekers({ status: "paused", application_deadline: "2999-01-01" })).toBe(false);
  expect(isVisibleToSeekers({ status: "active", application_deadline: "2000-01-01" })).toBe(false);
});
