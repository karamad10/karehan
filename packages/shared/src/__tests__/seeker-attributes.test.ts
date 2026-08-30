import { ageFromDob, dobForAge, salaryBracketById } from "../seeker-attributes";

// "Now" is pinned so the birthday-boundary cases below are deterministic
// regardless of what day the suite actually runs on.
beforeAll(() => jest.useFakeTimers().setSystemTime(new Date("2026-06-15T00:00:00Z")));
afterAll(() => jest.useRealTimers());

it("counts a birthday that has already passed this year", () => {
  expect(ageFromDob("1996-01-01")).toBe(30); // Jan 1 < Jun 15 → birthday already happened
});
it("does not count a birthday later this year", () => {
  expect(ageFromDob("1996-12-31")).toBe(29); // Dec 31 > Jun 15 → not yet
});
it("counts the birthday itself as turned", () => {
  expect(ageFromDob("1996-06-15")).toBe(30);
});
it("returns null for empty, missing, or unparseable input", () => {
  expect(ageFromDob(null)).toBeNull();
  expect(ageFromDob(undefined)).toBeNull();
  expect(ageFromDob("")).toBeNull();
  expect(ageFromDob("not-a-date")).toBeNull();
});
it("rejects an out-of-range result rather than returning a nonsense age", () => {
  expect(ageFromDob("1850-01-01")).toBeNull();
});

it("round-trips dobForAge through ageFromDob", () => {
  expect(ageFromDob(dobForAge(30))).toBe(30);
  expect(ageFromDob(dobForAge(0))).toBe(0);
});

it("finds a salary bracket by id", () => {
  expect(salaryBracketById("3000-6000")).toEqual({ id: "3000-6000", label: "3,000 – 6,000", min: 3000, max: 6000 });
});
it("the top bracket is open-ended", () => {
  expect(salaryBracketById("25000-plus")?.max).toBeNull();
});
it("returns undefined for an unknown or missing id", () => {
  expect(salaryBracketById("not-a-bracket")).toBeUndefined();
  expect(salaryBracketById(undefined)).toBeUndefined();
});
