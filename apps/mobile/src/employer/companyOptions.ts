export const COMPANY_INDUSTRIES = [
  "Administration", "Construction", "Customer Service", "Data & Analytics",
  "Design", "Education", "Engineering", "Energy", "Finance", "Healthcare",
  "Hospitality", "Human Resources", "Legal", "Logistics", "Manufacturing",
  "Marketing", "Operations", "Product", "Retail", "Security", "Technology", "Other",
] as const;

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+"] as const;

/**
 * "201-500" → "201–500 employees": an en dash and the unit, so a bare range of
 * numbers on the profile reads as a headcount. Stored values are unchanged.
 */
export function companySizeLabel(size: string | null | undefined, t: (key: string, vars?: Record<string, string | number>) => string): string | null {
  if (!size) return null;
  return t("{range} employees", { range: size.replace("-", "–") });
}
