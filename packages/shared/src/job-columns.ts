/**
 * What a job card needs, as a PostgREST select list. No descriptions: no card
 * shows one, and in two languages they were most of what the feed sent.
 *
 * Never `select("*")` on `jobs`: that also sends `embedding`, the 1,024 numbers
 * the matching uses, about 12 KB for every job in the list.
 *
 * Literal strings, so Supabase can still work out the row type.
 */
export const JOB_CARD_COLUMNS =
  "id, employer_id, title, category, employment_type, location_mode, location_text, salary_min, salary_max, salary_currency, salary_period, application_deadline, status, is_featured, created_at, updated_at, hidden_by_admin, moderation_reason, experience_min, experience_max, apply_url, is_test_data, test_data_expires_at, test_data_label, experience_level, nationality_requirement, education_level_required, gender_preference, designation, title_ar, client_company_id, is_confidential, criteria_flags, criteria_reviewed_at, criteria_reviewed_by" as const;

/** Everything a screen about one job may need. */
export const JOB_COLUMNS = `${JOB_CARD_COLUMNS}, description, description_ar` as const;

/** Never sent to a screen. */
export const JOB_INTERNAL_COLUMNS = ["embedding", "embedding_updated_at"] as const;
