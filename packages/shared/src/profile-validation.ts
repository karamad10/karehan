import { z } from "zod";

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
});
export type ExperienceInput = z.infer<typeof experienceSchema>;

const currentYear = new Date().getFullYear();
export const educationSchema = z.object({
  institution: z.string().min(1, "Institution is required"),
  degree: z.string().optional().nullable(),
  field_of_study: z.string().optional().nullable(),
  start_year: z.number().int().min(1950).max(currentYear + 10).optional().nullable(),
  end_year: z.number().int().min(1950).max(currentYear + 10).optional().nullable(),
  description: z.string().optional().nullable(),
});
export type EducationInput = z.infer<typeof educationSchema>;

const optionalUrl = z.string().url().optional().or(z.literal("")).nullable();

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
  location: z.string().max(120).optional().nullable(),
  phone: optionalPhone,
});
export type AboutInput = z.infer<typeof aboutSchema>;

export const companyDetailsSchema = z.object({
  company_name: z.string().min(1, "Company name is required"),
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
