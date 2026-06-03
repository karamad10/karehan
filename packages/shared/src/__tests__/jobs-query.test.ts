import { buildJobFilter } from "../jobs-query";
it("drops empty fields and keeps set ones", () => {
  expect(buildJobFilter({ keyword: "", category: "Engineering", employmentType: "", locationMode: "remote", salaryMin: 0, postedWithinDays: 0 }))
    .toEqual({ category: "Engineering", locationMode: "remote" });
});
it("keeps keyword, salaryMin, postedWithinDays when meaningful", () => {
  expect(buildJobFilter({ keyword: "react", category: "", employmentType: "full_time", locationMode: "", salaryMin: 5000, postedWithinDays: 7 }))
    .toEqual({ keyword: "react", employmentType: "full_time", salaryMin: 5000, postedWithinDays: 7 });
});
