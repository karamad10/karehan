import { timeAgo } from "../timeAgo";

const NOW = new Date("2026-08-29T12:00:00Z").getTime();
const ago = (ms: number) => new Date(NOW - ms).toISOString();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

it("collapses recent times to a compact unit", () => {
  expect(timeAgo(ago(30_000), NOW)).toBe("now");
  expect(timeAgo(ago(5 * MINUTE), NOW)).toBe("5m");
  expect(timeAgo(ago(3 * HOUR), NOW)).toBe("3h");
  expect(timeAgo(ago(2 * DAY), NOW)).toBe("2d");
  expect(timeAgo(ago(21 * DAY), NOW)).toBe("3w");
});

it("falls back to a date past roughly a month", () => {
  expect(timeAgo(ago(200 * DAY), NOW)).toContain("2026");
});

it("never renders a negative age for a clock-skewed future post", () => {
  expect(timeAgo(new Date(NOW + HOUR).toISOString(), NOW)).toBe("now");
});

it("returns empty for an unparseable timestamp rather than 'Invalid Date'", () => {
  expect(timeAgo("not-a-date", NOW)).toBe("");
});
