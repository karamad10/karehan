import { shouldSendPush } from "../push-policy";
it("respects the master switch", () => {
  expect(shouldSendPush({ push_enabled: false, app_status_updates: true, new_applicants: true }, "status_update")).toBe(false);
});
it("respects the per-type flag", () => {
  expect(shouldSendPush({ push_enabled: true, app_status_updates: false, new_applicants: true }, "status_update")).toBe(false);
  expect(shouldSendPush({ push_enabled: true, app_status_updates: true, new_applicants: true }, "status_update")).toBe(true);
});
it("defaults to true when prefs are absent", () => {
  expect(shouldSendPush(null, "application_received")).toBe(true);
});
