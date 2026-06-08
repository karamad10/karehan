import { notificationRoute } from "../notification-route";
it("routes status_update to the seeker job detail", () => {
  expect(notificationRoute({ type: "status_update", data: { jobId: "j1" } })).toBe("/(seeker)/job-detail?id=j1");
});
it("routes application_received to the applicant screen", () => {
  expect(notificationRoute({ type: "application_received", data: { applicationId: "a1" } })).toBe("/(employer)/applicant?applicationId=a1");
});
it("falls back to null when data is missing", () => {
  expect(notificationRoute({ type: "status_update", data: {} })).toBeNull();
});
it("routes payment notifications to the employer billing screen", () => {
  for (const type of ["subscription_activated", "payment_failed", "subscription_canceled"]) {
    expect(notificationRoute({ type, data: {} })).toBe("/(employer)/billing");
  }
});
