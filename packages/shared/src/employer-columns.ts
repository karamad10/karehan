/**
 * Which employer_profiles columns a signed-in user may read directly, and
 * which only reach the company's own members through the
 * `employer_private_profile(org)` RPC (migration
 * 20260930181117_employer_private_columns). Selecting a private column
 * directly fails with "permission denied", so never `select("*")` on this table.
 */
export const EMPLOYER_PUBLIC_COLUMNS = [
  "profile_id",
  "company_name",
  "logo_url",
  "cover_image_url",
  "industry",
  "size",
  "hq_location",
  "website",
  "description",
  "is_featured_employer",
  "account_kind",
  "email_domain_verified",
  "license_verified",
  "career_page_enabled",
  "career_page_slug",
  "career_page_headline",
  "career_page_intro",
] as const;

export const EMPLOYER_PRIVATE_COLUMNS = [
  "contact_name",
  "contact_email",
  "contact_phone",
  "trade_license_no",
  "ai_match_enabled",
  "intent_text",
  "intent_answers",
  "intent_parsed",
  "intent_parsed_at",
  "intent_embedding",
  "last_manual_match_at",
] as const;

/** The public columns as a PostgREST select list. */
export const EMPLOYER_PUBLIC_SELECT = EMPLOYER_PUBLIC_COLUMNS.join(", ");
