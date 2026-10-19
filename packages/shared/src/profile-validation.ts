import { z } from "zod";
import {
  EDUCATION_LEVELS,
  GENDERS,
  NOTICE_PERIODS,
  VISA_STATUSES,
} from "./seeker-attributes";
import { validateGrade } from "./grading";
import { placeholderIssue } from "./placeholder-text";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const experienceSchema = z.object({
  title: z.string().trim().min(1, "Job title is required").max(120, "Keep the title under 120 characters"),
  company: z.string().trim().min(1, "Company is required").max(120, "Keep the company under 120 characters"),
  start_date: z.string().min(1, "Start date is required").regex(ISO_DATE, "Use the YYYY-MM-DD format").refine(isRealDate, "That date doesn't exist"),
  end_date: z.string().optional().nullable().refine((s) => !s || (ISO_DATE.test(s) && isRealDate(s)), "Use the YYYY-MM-DD format"),
  is_current: z.boolean().default(false),
  description: z.string().max(600, "Keep the description under 600 characters").optional().nullable(),
}).refine((v) => !v.end_date || v.end_date >= v.start_date, {
  message: "End date must be on or after the start date", path: ["end_date"],
}).refine((v) => v.start_date <= new Date().toISOString().slice(0, 10), {
  message: "Start date can't be in the future", path: ["start_date"],
});
export type ExperienceInput = z.infer<typeof experienceSchema>;

const currentYear = new Date().getFullYear();
export const educationSchema = z.object({
  institution: z.string().min(1, "Institution is required"),
  degree: z.string().optional().nullable(),
  field_of_study: z.string().optional().nullable(),
  start_year: z.number().int().min(1950).max(currentYear + 10).optional().nullable(),
  end_year: z.number().int().min(1950).max(currentYear + 10).optional().nullable(),
  // Grade is optional; when present it must be valid for the chosen system (#6).
  grade_system: z.string().optional().or(z.literal("")).nullable(),
  grade: z.string().max(40).optional().or(z.literal("")).nullable(),
  description: z.string().optional().nullable(),
}).superRefine((v, ctx) => {
  const err = validateGrade(v.grade_system, v.grade);
  if (err) ctx.addIssue({ code: z.ZodIssueCode.custom, message: err, path: ["grade"] });
});
export type EducationInput = z.infer<typeof educationSchema>;

// Accept URLs with or without a scheme and normalize to https:// on save
// (audit #15). "example.com" → "https://example.com"; blanks stay blank.
const optionalUrl = z
  .string()
  .trim()
  .transform((s) => (s === "" ? "" : /^https?:\/\//i.test(s) ? s : `https://${s}`))
  .pipe(z.string().url().or(z.literal("")))
  .optional()
  .nullable();

// Lenient international phone: optional leading +, then 7–19 digits, allowing
// spaces, dashes and parens. Empty allowed (phone is optional).
export const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,18}$/;
const optionalPhone = z
  .string()
  .trim()
  .regex(PHONE_RE, "Enter a valid phone number")
  .optional()
  .or(z.literal(""))
  .nullable();

export const linksSchema = z.object({
  linkedin_url: optionalUrl,
  website_url: optionalUrl,
  github_url: optionalUrl,
});
export type LinksInput = z.infer<typeof linksSchema>;

export const aboutSchema = z.object({
  headline: z.string().max(120).optional().nullable(),
  bio: z.string().max(600).optional().nullable(),
  // `location` is now the city (free text); `country_code` is the ISO alpha-2
  // country picked from a dropdown (audit #1).
  location: z.string().max(120).optional().nullable(),
  country_code: z.string().regex(/^[A-Z]{2}$/, "Select a country").optional().or(z.literal("")).nullable(),
  phone: optionalPhone,
});
export type AboutInput = z.infer<typeof aboutSchema>;

// Structured seeker attributes edited on the profile "Details" screen and used by
// the employer candidate search. Everything optional; a blank string coerces to
// null so we don't write empty strings into enum/date columns.
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), schema.nullable());

export const seekerDetailsSchema = z.object({
  // Coerced "" → null so an empty input never reaches the Postgres date column
  // (which rejects '' with "invalid input syntax for type date").
  date_of_birth: emptyToNull(
    z
      .string()
      .regex(ISO_DATE, "Use the YYYY-MM-DD format")
      .refine(isRealDate, "That date doesn't exist")
      .refine((s) => {
        const year = Number(s.slice(0, 4));
        const now = new Date().getFullYear();
        return year >= now - 100 && year <= now - 14;
      }, "Enter a realistic date of birth"),
  ),
  gender: emptyToNull(z.enum(GENDERS)),
  nationality: z.string().max(60).optional().or(z.literal("")).nullable(),
  willing_to_relocate: z.boolean().default(false),
  visa_status: emptyToNull(z.enum(VISA_STATUSES)),
  notice_period: emptyToNull(z.enum(NOTICE_PERIODS)),
  has_driving_license: z.boolean().default(false),
  driving_license_type: z.string().max(60).optional().or(z.literal("")).nullable(),
  education_level: emptyToNull(z.enum(EDUCATION_LEVELS)),
  field_of_study: z.string().max(120).optional().or(z.literal("")).nullable(),
  total_experience_years: z
    .number()
    .int("Experience must be a whole number of years")
    .min(0, "Experience can't be negative")
    .max(60, "Experience looks too large")
    .optional()
    .nullable(),
  desired_salary: z
    .number()
    .int("Salary must be a whole number")
    .positive("Salary must be greater than zero")
    .max(100_000_000, "Salary is too large")
    .optional()
    .nullable(),
  desired_salary_currency: z.string().max(8).optional().or(z.literal("")).nullable(),
});
export type SeekerDetailsInput = z.infer<typeof seekerDetailsSchema>;

export const companyDetailsSchema = z.object({
  company_name: z
    .string()
    .min(1, "Company name is required")
    .superRefine((v, ctx) => {
      const issue = placeholderIssue(v);
      if (issue === "short") ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Company name is too short" });
      else if (issue === "no_letters") ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Company name needs letters" });
      else if (issue) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter your real company name" });
    }),
  industry: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  hq_location: z.string().optional().nullable(),
  website: optionalUrl,
});
export type CompanyDetailsInput = z.infer<typeof companyDetailsSchema>;

export const contactSchema = z.object({
  contact_name: z.string().optional().nullable(),
  contact_email: z.string().email().optional().or(z.literal("")).nullable(),
  contact_phone: optionalPhone,
});
export type ContactInput = z.infer<typeof contactSchema>;

export function normalizeSkill(name: string): string {
  return name.trim().toLowerCase();
}
