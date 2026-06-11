import { postJobSchema, SALARY_LIMIT } from "../job-validation";
const base = { title:"Dev", category:"Engineering", employment_type:"full_time", location_mode:"remote", location_text:"", description:"Build delightful mobile experiences.", application_deadline:"2999-01-01" };
it("accepts a valid job", () => { expect(postJobSchema.safeParse(base).success).toBe(true); });
it("requires title, category, description and deadline", () => {
  expect(postJobSchema.safeParse({ ...base, title:"" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, category:"" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, description:"" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, application_deadline:"" }).success).toBe(false);
});
it("rejects too-short title and description", () => {
  expect(postJobSchema.safeParse({ ...base, title:"ab" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, description:"too short" }).success).toBe(false);
});
it("rejects an invalid employment type and salary_min > salary_max", () => {
  expect(postJobSchema.safeParse({ ...base, employment_type:"nope" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, salary_min:9000, salary_max:1000 }).success).toBe(false);
});
it("rejects salaries that overflow a Postgres int", () => {
  expect(postJobSchema.safeParse({ ...base, salary_min: 32313123123 }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, salary_max: SALARY_LIMIT + 1 }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, salary_min: SALARY_LIMIT }).success).toBe(true);
});
it("rejects malformed, impossible, and past deadlines", () => {
  expect(postJobSchema.safeParse({ ...base, application_deadline:"01-01-2999" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, application_deadline:"2999-02-31" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, application_deadline:"2020-01-01" }).success).toBe(false);
});
