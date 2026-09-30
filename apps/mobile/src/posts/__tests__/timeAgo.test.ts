import { formatTimeAgo, timeAgo } from "../timeAgo";

const NOW = new Date("2026-08-29T12:00:00Z").getTime();
const ago = (ms: number) => new Date(NOW - ms).toISOString();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

it("collapses recent times to a compact unit", () => {
  expect(formatTimeAgo(ago(30_000), "en", NOW)).toBe("now");
  expect(formatTimeAgo(ago(5 * MINUTE), "en", NOW)).toBe("5m");
  expect(formatTimeAgo(ago(3 * HOUR), "en", NOW)).toBe("3h");
  expect(formatTimeAgo(ago(2 * DAY), "en", NOW)).toBe("2d");
  expect(formatTimeAgo(ago(21 * DAY), "en", NOW)).toBe("3w");
});

it("returns a key and a value, never a glued string", () => {
  expect(timeAgo(ago(3 * HOUR), NOW)).toEqual({ key: "{n}h", vars: { n: 3 } });
});

// Report RPT-2026-014 §6: "2h ago" instead of «منذ ساعتين».
it("speaks Arabic in Arabic", () => {
  expect(formatTimeAgo(ago(30_000), "ar", NOW)).toBe("الآن");
  const hours = formatTimeAgo(ago(3 * HOUR), "ar", NOW);
  expect(hours).toContain("3");
  expect(hours).not.toMatch(/[a-z]/i);
  expect(formatTimeAgo(ago(2 * DAY), "ar", NOW)).not.toMatch(/[a-z]/i);
});

it("falls back to a date once it stops being recent", () => {
  expect(formatTimeAgo(ago(200 * DAY), "en", NOW)).toContain("2026");
});

it("treats a clock-skewed future timestamp as now", () => {
  expect(formatTimeAgo(new Date(NOW + HOUR).toISOString(), "en", NOW)).toBe("now");
});

it("renders nothing for an unparseable date", () => {
  expect(formatTimeAgo("not-a-date", "en", NOW)).toBe("");
});
