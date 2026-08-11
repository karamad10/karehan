import { validateGrade } from "../grading";

it("validates grade against the selected system (#6)", () => {
  expect(validateGrade("percentage", "1000")).toMatch(/between 0 and 100/);
  expect(validateGrade("percentage", "87.5")).toBeNull();
  expect(validateGrade("gpa_4", "5")).toMatch(/between 0 and 4/);
  expect(validateGrade("gpa_4", "3.8")).toBeNull();
  expect(validateGrade("gpa_5", "4.9")).toBeNull();
  expect(validateGrade("class", "First Class")).toBeNull();
  expect(validateGrade("class", "Nope")).toMatch(/valid class/);
  // Optional: no system or no grade is not an error.
  expect(validateGrade("", "")).toBeNull();
  expect(validateGrade("percentage", "")).toBeNull();
  expect(validateGrade("percentage", "abc")).toMatch(/number/);
});
