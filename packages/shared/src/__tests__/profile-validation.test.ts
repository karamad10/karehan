import { experienceSchema, educationSchema, linksSchema, normalizeSkill } from "../profile-validation";
it("requires title, company, start_date for experience", () => {
  expect(experienceSchema.safeParse({ title:"", company:"X", start_date:"2020-01-01", is_current:true }).success).toBe(false);
  expect(experienceSchema.safeParse({ title:"Dev", company:"X", start_date:"2020-01-01", is_current:true }).success).toBe(true);
});
it("rejects an out-of-range graduation year", () => {
  expect(educationSchema.safeParse({ institution:"AUS", end_year: 1800 }).success).toBe(false);
  expect(educationSchema.safeParse({ institution:"AUS", end_year: 2020 }).success).toBe(true);
});
it("validates optional URL links", () => {
  expect(linksSchema.safeParse({ linkedin_url: "not a url" }).success).toBe(false);
  expect(linksSchema.safeParse({ linkedin_url: "https://linkedin.com/in/x" }).success).toBe(true);
  expect(linksSchema.safeParse({}).success).toBe(true);
});
it("normalizes skill names for dedupe", () => { expect(normalizeSkill("  React Native ")).toBe("react native"); });
