import { formatDate, DATE_TIME } from "../formatDate";

it("formats a valid ISO date in the app language", () => {
  expect(formatDate("2026-12-01T16:00:00Z", "en")).toBe("1 Dec 2026");
  const ar = formatDate("2026-12-01T16:00:00Z", "ar");
  expect(ar).toMatch(/ديسمبر/);
  expect(ar).not.toMatch(/Dec/);
});

it("accepts date and time components without throwing", () => {
  expect(formatDate("2026-12-01T16:00:00Z", "en", { ...DATE_TIME, timeZone: "UTC" })).toMatch(/1 Dec 2026.*16:00/);
});

it("returns an empty string for missing or invalid input", () => {
  expect(formatDate("not a date", "en")).toBe("");
  expect(formatDate(null, "ar")).toBe("");
  expect(formatDate(undefined, "en")).toBe("");
  expect(formatDate("", "en")).toBe("");
});
