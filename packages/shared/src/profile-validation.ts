import { z } from "zod";

export const experienceSchema = z.object({
  title: z.string().min(1, "Job title is required"),
  company: z.string().min(1, "Company is required"),
  start_date: z.string().min(1, "Start date is required"),
  end_date: z.string().optional().nullable(),
  is_current: z.boolean().default(false),
  description: z.string().optional().nullable(),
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
  phone: z.string().max(30).optional().nullable(),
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
  contact_phone: z.string().optional().nullable(),
});
export type ContactInput = z.infer<typeof contactSchema>;

export function normalizeSkill(name: string): string {
  return name.trim().toLowerCase();
}
