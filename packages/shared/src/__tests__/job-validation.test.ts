import { postJobSchema } from "../job-validation";
const base = { title:"Dev", category:"Engineering", employment_type:"full_time", location_mode:"remote", location_text:"", description:"Build things", application_deadline:"2999-01-01" };
it("accepts a valid job", () => { expect(postJobSchema.safeParse(base).success).toBe(true); });
it("requires title and description and deadline", () => {
  expect(postJobSchema.safeParse({ ...base, title:"" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, description:"" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, application_deadline:"" }).success).toBe(false);
});
it("rejects an invalid employment type and salary_min > salary_max", () => {
  expect(postJobSchema.safeParse({ ...base, employment_type:"nope" }).success).toBe(false);
  expect(postJobSchema.safeParse({ ...base, salary_min:9000, salary_max:1000 }).success).toBe(false);
});
