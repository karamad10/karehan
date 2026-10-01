/**
 * Names the database seeds and the apps show as UI labels.
 *
 * Job categories and languages are rows, not enums, so their display text lives
 * in the `job_categories` / `languages` tables in English. The apps translate
 * them for display (the stored value stays English — it is what filters and
 * matching compare). These lists mirror the seed migrations so the Arabic
 * coverage test can require a translation for each; `taxonomy.test.ts` fails if
 * a seed changes without them.
 */
export const SEEDED_JOB_CATEGORIES = [
  "Engineering", "Design", "Product", "Sales", "Marketing", "Finance", "Human Resources",
  "Operations", "Customer Service", "Healthcare", "Education", "Legal", "Logistics", "Hospitality",
  "Construction", "Administration", "Data & Analytics", "Security", "Retail", "Other",
] as const;

export const SEEDED_LANGUAGES = [
  "Arabic", "English", "French", "Hindi", "Urdu", "Tagalog", "Bengali", "Malayalam",
  "Tamil", "Spanish", "German", "Chinese", "Russian", "Turkish", "Persian",
] as const;
