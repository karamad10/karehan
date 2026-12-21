/**
 * Every job_seeker_profiles column the app may read directly.
 *
 * Phone, date of birth and the CV path are left out on purpose: they come from
 * the my_private_details() RPC (your own) or applicant_contacts() (people who
 * applied to your company). Direct reads of those columns are being switched
 * off at the database (see migration 20261222090000), so never add them here
 * and never use select("*") on this table.
 */
// One literal string, so supabase-js can type the rows it returns.
export const SEEKER_PUBLIC_COLUMNS =
  "profile_id,headline,bio,location,country_code,nationality,gender,visa_status,notice_period,education_level,field_of_study,total_experience_years,desired_salary,desired_salary_currency,has_driving_license,driving_license_type,willing_to_relocate,preferred_countries,preferred_cities,linkedin_url,github_url,website_url,completeness_pct,cv_uploaded_at,ai_cv_consent_at,ai_match_enabled,intent_text,intent_answers,intent_parsed,intent_parsed_at,last_manual_match_at" as const;
