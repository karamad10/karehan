import { SERVER_NOTIFICATION_TITLES, notificationBody, notificationTitle } from "../body";
import { translate } from "../../i18n/translate";
import { DATE_TIME, formatDate } from "../../lib/formatDate";

const ar = (k: string, v?: Record<string, string | number>) => translate("ar", k, v);
const en = (k: string, v?: Record<string, string | number>) => translate("en", k, v);
const latin = /[A-Za-z]/;

it("translates every fixed title the server sends", () => {
  for (const title of SERVER_NOTIFICATION_TITLES) expect(notificationTitle({ title }, ar)).not.toMatch(latin);
});

it("re-renders titles that carry a value", () => {
  expect(notificationTitle({ title: "Acme invited you to their team" }, ar)).toContain("Acme");
  expect(notificationTitle({ title: "Acme invited you to their team" }, ar)).not.toMatch(/invited/);
  expect(notificationTitle({ title: "3 new job matches" }, ar)).toContain("3");
  expect(notificationTitle({ title: "3 new job matches" }, ar)).not.toMatch(latin);
  expect(notificationTitle({ title: "1 new job match" }, ar)).not.toMatch(latin);
  expect(notificationTitle({ title: "2 candidate matches" }, ar)).not.toMatch(latin);
  expect(notificationTitle({ title: "You're on Premium" }, ar)).not.toMatch(latin);
});

it("leaves English untouched and passes an unknown title through", () => {
  expect(notificationTitle({ title: "3 new job matches" }, en)).toBe("3 new job matches");
  expect(notificationTitle({ title: "Something new from the server" }, ar)).toBe("Something new from the server");
  expect(notificationTitle({ title: null }, ar)).toBe("");
});

// Report RPT-2026-014 §7: "UTC 19:00" in the interview notification.
describe("interview body", () => {
  const n = {
    type: "interview_scheduled",
    body: "Senior Accountant · Dec 01, 19:00 Asia/Damascus",
    data: { scheduledAt: "2026-12-01T16:00:00+00:00", timezone: "Asia/Damascus" },
  };

  it("re-renders the time from the instant, in the device's zone, never naming UTC", () => {
    const body = notificationBody(n, "en");
    expect(body).toBe(`Senior Accountant · ${formatDate("2026-12-01T16:00:00Z", "en", DATE_TIME)}`);
    expect(body).not.toMatch(/UTC|Asia\//);
  });

  it("renders the time in Arabic in the Arabic app", () => {
    const body = notificationBody(n, "ar");
    expect(body.startsWith("Senior Accountant · ")).toBe(true);
    expect(body.slice("Senior Accountant · ".length)).not.toMatch(latin);
  });

  it("keeps a job title that itself contains the separator", () => {
    expect(notificationBody({ ...n, body: "Sales · Riyadh · Dec 01, 19:00 Asia/Riyadh" }, "en")).toMatch(/^Sales · Riyadh · /);
  });

  it("leaves other notifications, and old ones without the instant, as sent", () => {
    expect(notificationBody({ type: "status_update", body: "Moved to shortlisted." }, "ar")).toBe("Moved to shortlisted.");
    expect(notificationBody({ type: "interview_scheduled", body: "Dev · Dec 01, 16:00 UTC", data: { interviewId: "x" } }, "en")).toBe(
      "Dev · Dec 01, 16:00 UTC",
    );
  });
});
