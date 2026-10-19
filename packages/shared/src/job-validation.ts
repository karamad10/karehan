import { z } from "zod";
import { placeholderIssue } from "./placeholder-text";
import { EMPLOYMENT_TYPES, LOCATION_MODES } from "./job-types";
import { EDUCATION_LEVELS, EXPERIENCE_LEVELS, GENDERS } from "./seeker-attributes";

// Postgres `int` columns cap at 2,147,483,647 — keep salaries well inside that.
export const SALARY_LIMIT = 100_000_000;

const salary = z
  .number()
  .int("Salary must be a whole number")
  .positive("Salary must be greater than zero")
  .max(SALARY_LIMIT, "Salary is too large")
  .optional()
  .nullable();

// Years of experience the role expects. Whole years, 0–60 is plenty.
const experienceYears = z
  .number()
  .int("Experience must be a whole number of years")
  .min(0, "Experience can't be negative")
  .max(60, "Experience looks too large")
  .optional()
  .nullable();

const todayISO = () => new Date().toISOString().slice(0, 10);

export const postJobSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Keep the title under 120 characters")
    .superRefine((v, ctx) => {
      const issue = placeholderIssue(v);
      if (issue === "no_letters") ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Job title needs letters" });
      else if (issue === "placeholder") ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter the real job title" });
    }),
  // Optional Arabic translations (audit #14).
  title_ar: z.string().trim().max(120, "Keep the title under 120 characters").optional().nullable().or(z.literal("")),
  category: z.string().min(1, "Pick a category"),
  employment_type: z.enum(EMPLOYMENT_TYPES),
  location_mode: z.enum(LOCATION_MODES),
  location_text: z.string().trim().max(120, "Keep the location under 120 characters").optional().nullable(),
  apply_url: z
    .string()
    .trim()
    .url("Enter a valid URL (https://…)")
    .max(500, "URL is too long")
    .optional()
    .nullable()
    .or(z.literal("")),
  salary_min: salary,
  salary_max: salary,
  salary_currency: z.string().optional().nullable(),
  salary_period: z.string().optional().nullable(),
  experience_min: experienceYears,
  experience_max: experienceYears,
  experience_level: z.enum(EXPERIENCE_LEVELS).optional().nullable(),
  education_level_required: z.enum(EDUCATION_LEVELS).optional().nullable(),
  gender_preference: z.enum(GENDERS).optional().nullable(),
  nationality_requirement: z.string().trim().max(120).optional().nullable().or(z.literal("")),
  designation: z.string().trim().max(120).optional().nullable().or(z.literal("")),
  description: z.string().trim().min(20, "Describe the role in at least 20 characters").max(5000, "Keep the description under 5000 characters"),
  description_ar: z.string().trim().max(5000, "Keep the description under 5000 characters").optional().nullable().or(z.literal("")),
  application_deadline: z
    .string()
    .min(1, "Deadline is required")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format")
    .refine((s) => {
      const d = new Date(`${s}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
    }, "That date doesn't exist")
    .refine((s) => s >= todayISO(), "Deadline must be today or later"),
})
  .refine((v) => !(v.salary_min && v.salary_max) || v.salary_min <= v.salary_max, {
    message: "Minimum salary must be ≤ maximum", path: ["salary_max"],
  })
  .refine(
    (v) =>
      v.experience_min == null ||
      v.experience_max == null ||
      v.experience_min <= v.experience_max,
    { message: "Minimum experience must be ≤ maximum", path: ["experience_max"] },
  );
export type PostJobInput = z.infer<typeof postJobSchema>;
