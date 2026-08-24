import { experienceSchema, educationSchema, linksSchema, normalizeSkill } from "../profile-validation";
it("requires title, company, start_date for experience", () => {
  expect(experienceSchema.safeParse({ title:"", company:"X", start_date:"2020-01-01", is_current:true }).success).toBe(false);
  expect(experienceSchema.safeParse({ title:"Dev", company:"X", start_date:"2020-01-01", is_current:true }).success).toBe(true);
});
it("rejects a future start date (#4)", () => {
  const nextYear = `${new Date().getFullYear() + 1}-01-01`;
  expect(experienceSchema.safeParse({ title:"Dev", company:"X", start_date: nextYear, is_current:true }).success).toBe(false);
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
it("accepts scheme-less URLs and normalizes them to https:// on save (#15)", () => {
  const r = linksSchema.safeParse({ website_url: "example.com/me" });
  expect(r.success).toBe(true);
  if (r.success) expect(r.data.website_url).toBe("https://example.com/me");
  // Blank stays blank; an existing scheme is preserved.
  expect(linksSchema.safeParse({ website_url: "" }).data?.website_url).toBe("");
  expect(linksSchema.safeParse({ website_url: "http://x.dev" }).data?.website_url).toBe("http://x.dev");
});
it("normalizes skill names for dedupe", () => { expect(normalizeSkill("  React Native ")).toBe("react native"); });

import { seekerDetailsSchema } from "../profile-validation";
it("coerces empty seeker detail strings to null (never '' into date/enum columns)", () => {
  const r = seekerDetailsSchema.safeParse({
    date_of_birth: "", gender: "", visa_status: "", notice_period: "", education_level: "",
    willing_to_relocate: false, has_driving_license: false,
  });
  expect(r.success).toBe(true);
  if (r.success) {
    expect(r.data.date_of_birth).toBeNull();
    expect(r.data.gender).toBeNull();
    expect(r.data.visa_status).toBeNull();
  }
});
it("validates a real date of birth and rejects nonsense", () => {
  expect(seekerDetailsSchema.safeParse({ date_of_birth: "1995-06-15", willing_to_relocate: false, has_driving_license: false }).success).toBe(true);
  expect(seekerDetailsSchema.safeParse({ date_of_birth: "2025-01-01", willing_to_relocate: false, has_driving_license: false }).success).toBe(false);
  expect(seekerDetailsSchema.safeParse({ date_of_birth: "1995-13-40", willing_to_relocate: false, has_driving_license: false }).success).toBe(false);
});
