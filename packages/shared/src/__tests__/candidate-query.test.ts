import { buildCandidateFilter, countCandidateFilters, DEFAULT_CANDIDATE_SORT } from "../candidate-query";
import { ageFromDob, dobForAge, salaryBracketById } from "../seeker-attributes";

it("drops blanks/zeros and defaults the sort", () => {
  expect(
    buildCandidateFilter({
      keyword: "  ",
      nationality: "Emirati",
      gender: "female",
      ageMin: 0,
      experienceMin: 3,
      salaryMin: 0,
      willingToRelocate: false,
    }),
  ).toEqual({
    sort: DEFAULT_CANDIDATE_SORT,
    nationality: "Emirati",
    gender: "female",
    ageMin: 0,
    experienceMin: 3,
  });
});

it("keeps explicit sort and boolean flags", () => {
  const f = buildCandidateFilter({ sort: "salary_desc", willingToRelocate: true, hasDrivingLicense: true });
  expect(f.sort).toBe("salary_desc");
  expect(f.willingToRelocate).toBe(true);
  expect(f.hasDrivingLicense).toBe(true);
});

it("counts active filters ignoring sort and false flags", () => {
  expect(countCandidateFilters({ sort: "most_relevant", willingToRelocate: false })).toBe(0);
  expect(countCandidateFilters({ nationality: "Saudi", visaStatus: "own_visa" })).toBe(2);
});

it("resolves salary brackets by id", () => {
  expect(salaryBracketById("25000-plus")).toMatchObject({ min: 25000, max: null });
  expect(salaryBracketById(undefined)).toBeUndefined();
});

it("computes age from dob and round-trips dobForAge", () => {
  expect(ageFromDob("")).toBeNull();
  expect(ageFromDob("not-a-date")).toBeNull();
  expect(ageFromDob(dobForAge(30))).toBe(30);
});
