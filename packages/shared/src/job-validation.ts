import { z } from "zod";
import { EMPLOYMENT_TYPES, LOCATION_MODES } from "./job-types";

export const postJobSchema = z.object({
  title: z.string().min(1, "Title is required"),
  category: z.string().optional().nullable(),
  employment_type: z.enum(EMPLOYMENT_TYPES),
  location_mode: z.enum(LOCATION_MODES),
  location_text: z.string().optional().nullable(),
  salary_min: z.number().int().positive().optional().nullable(),
  salary_max: z.number().int().positive().optional().nullable(),
  salary_currency: z.string().optional().nullable(),
  salary_period: z.string().optional().nullable(),
  description: z.string().min(1, "Description is required"),
  application_deadline: z.string().min(1, "Deadline is required"),
}).refine((v) => !(v.salary_min && v.salary_max) || v.salary_min <= v.salary_max, {
  message: "Minimum salary must be ≤ maximum", path: ["salary_max"],
});
export type PostJobInput = z.infer<typeof postJobSchema>;
