import { buildJobFilter } from "../jobs-query";
it("drops empty fields and keeps set ones", () => {
  expect(buildJobFilter({ keyword: "", categories: ["Engineering"], employmentTypes: [], locationModes: ["remote"], salaryMin: 0, postedWithinDays: 0 }))
    .toEqual({ categories: ["Engineering"], locationModes: ["remote"] });
});
it("keeps keyword, salaryMin, postedWithinDays when meaningful", () => {
  expect(buildJobFilter({ keyword: "react", categories: [], employmentTypes: ["full_time"], locationModes: [], salaryMin: 5000, postedWithinDays: 7 }))
    .toEqual({ keyword: "react", employmentTypes: ["full_time"], salaryMin: 5000, postedWithinDays: 7 });
});
it("deduplicates and keeps multiple categorical selections", () => {
  expect(buildJobFilter({
    categories: ["Engineering", "Design", "Engineering"],
    experienceLevels: ["entry", "mid"],
  })).toEqual({
    categories: ["Engineering", "Design"],
    experienceLevels: ["entry", "mid"],
  });
});
