/**
 * Who may read rows in each public table that are NOT their own.
 *
 * Every public table must be listed here: a new table without an entry fails
 * rls-matrix.integration.test.ts, so nobody can add one without deciding who
 * sees it. Writing someone else's rows (UPDATE or DELETE) is never allowed for
 * anon, a seeker, an employer or an admin, so writes need no column here.
 *
 * Readers:
 *  - anon      not signed in
 *  - seeker    a freshly signed-up job seeker, stranger to all other data
 *  - employer  a freshly signed-up employer from another company
 *  - admin     a signed-in admin (the admin site itself uses the service role)
 */
export type Reader = "anon" | "seeker" | "employer" | "admin";

const NOBODY: Reader[] = [];
const SIGNED_IN: Reader[] = ["seeker", "employer", "admin"];
const EVERYONE: Reader[] = ["anon", "seeker", "employer", "admin"];
const EMPLOYERS: Reader[] = ["employer"];

export const RLS_MATRIX: Record<string, { readers: Reader[]; why: string }> = {
  ai_assist_outputs: { readers: NOBODY, why: "AI drafts belong to the user who asked" },
  ai_match_digests: { readers: NOBODY, why: "each user's weekly AI matches" },
  ai_response_settings: { readers: NOBODY, why: "an employer's auto-reply settings" },
  app_feedback: { readers: NOBODY, why: "feedback is read by admins through the service role" },
  app_settings: { readers: SIGNED_IN, why: "feature switches the app reads; no secrets" },
  app_settings_audit: { readers: NOBODY, why: "admin-only audit trail" },
  application_notes: { readers: NOBODY, why: "an employer's private notes on applicants" },
  applications: { readers: NOBODY, why: "only the applicant and the hiring company" },
  assessment_templates: { readers: NOBODY, why: "a company's own templates" },
  assessments: { readers: NOBODY, why: "only the candidate and the company" },
  beta_testers: { readers: NOBODY, why: "admin-only list of tester emails" },
  broadcasts: { readers: NOBODY, why: "admin-only history" },
  candidate_searches: { readers: NOBODY, why: "a company's own searches" },
  candidate_unlocks: { readers: NOBODY, why: "a company's own unlocks" },
  certifications: { readers: SIGNED_IN, why: "reference list for profiles" },
  client_companies: { readers: NOBODY, why: "a recruiter's own clients" },
  company_media: { readers: EVERYONE, why: "photos shown on public company pages" },
  content_reports: { readers: NOBODY, why: "reports are private to the reporter and admins" },
  credit_plan_allowances: { readers: SIGNED_IN, why: "plan price list the app shows" },
  credit_topups: { readers: NOBODY, why: "a company's purchases" },
  cv_extractions: { readers: NOBODY, why: "the seeker's own parsed CV" },
  cv_folder_items: { readers: NOBODY, why: "a company's own folders" },
  cv_folders: { readers: NOBODY, why: "a company's own folders" },
  education: { readers: EMPLOYERS, why: "employers search candidates by profile" },
  email_preferences: { readers: NOBODY, why: "each user's email choices and unsubscribe token" },
  employer_branding_grants: { readers: NOBODY, why: "a company's own grants" },
  employer_credits: { readers: NOBODY, why: "a company's own balances" },
  employer_profiles: { readers: NOBODY, why: "public company pages are served by RPCs, not this table" },
  follows: { readers: SIGNED_IN, why: "follower counts on public profiles" },
  interview_feedback: { readers: NOBODY, why: "a company's private feedback" },
  interviews: { readers: NOBODY, why: "only the candidate and the company" },
  job_assignments: { readers: NOBODY, why: "a company's internal assignments" },
  job_bookmarks: { readers: NOBODY, why: "each seeker's saved jobs" },
  job_categories: { readers: SIGNED_IN, why: "reference list" },
  job_invites: { readers: NOBODY, why: "only the invited seeker and the company" },
  job_match_email_jobs: { readers: NOBODY, why: "email send log, service role only" },
  job_search: { readers: NOBODY, why: "search index; read only through search_jobs / public_jobs" },
  job_match_email_sends: { readers: NOBODY, why: "email send log, service role only" },
  ops_events: { readers: NOBODY, why: "production failure log for the monitor, service role only" },
  ops_alert_state: { readers: NOBODY, why: "production checks failing right now, service role only" },
  ops_alert_runs: { readers: NOBODY, why: "when the production check last ran, service role only" },
  job_seeker_certifications: { readers: EMPLOYERS, why: "employers search candidates by profile" },
  job_seeker_languages: { readers: EMPLOYERS, why: "employers search candidates by profile" },
  job_seeker_profiles: { readers: EMPLOYERS, why: "employers search candidates by profile (see SENSITIVE_EXPOSED)" },
  job_seeker_skills: { readers: EMPLOYERS, why: "employers search candidates by profile" },
  job_skills: { readers: SIGNED_IN, why: "skills on live jobs" },
  jobs: { readers: SIGNED_IN, why: "live jobs are browsable by everyone signed in" },
  languages: { readers: SIGNED_IN, why: "reference list" },
  message_thread_reads: { readers: NOBODY, why: "each user's read markers" },
  message_threads: { readers: NOBODY, why: "only the two participants" },
  messages: { readers: NOBODY, why: "only the two participants" },
  notification_preferences: { readers: NOBODY, why: "each user's settings" },
  notifications: { readers: NOBODY, why: "each user's notifications" },
  organization_invites: { readers: NOBODY, why: "only the company and the invitee" },
  organization_members: { readers: NOBODY, why: "only the company's own members" },
  organizations: { readers: NOBODY, why: "only the company's own members" },
  plan_features: { readers: SIGNED_IN, why: "plan feature list the app shows" },
  post_images: { readers: NOBODY, why: "none yet in seed; images reach readers with their post" },
  posts: { readers: SIGNED_IN, why: "the feed" },
  profiles: { readers: EMPLOYERS, why: "employers see seeker names in search (see SENSITIVE_EXPOSED)" },
  push_tokens: { readers: NOBODY, why: "device tokens, service role only" },
  role_permissions: { readers: SIGNED_IN, why: "reference list of team roles" },
  saved_searches: { readers: NOBODY, why: "each user's searches" },
  upload_checks: { readers: NOBODY, why: "file-check verdicts (B4); each person sees only their own files' verdicts" },
  audit_log: { readers: NOBODY, why: "admin audit log (B3); the admin site reads it with the service role" },
  search_aliases: { readers: NOBODY, why: "search synonyms, read only by the search functions" },
  skills: { readers: SIGNED_IN, why: "reference list" },
  subscriptions: { readers: NOBODY, why: "a company's billing" },
  user_blocks: { readers: NOBODY, why: "each user's block list" },
  work_experience: { readers: EMPLOYERS, why: "employers search candidates by profile" },
};

/**
 * Personal or secret columns that someone other than the owner can read today.
 * The test fails if this list grows, and also if an entry stops being exposed
 * (so the list is updated when the leak is fixed).
 *
 * KNOWN ISSUE (found 21 Dec 2026): any employer, even on the free plan, can
 * read every job seeker's email, phone, date of birth and CV file path through
 * the API. The in-app "unlock" only hides them on screen. Fix tracked as the
 * follow-up to PR 4: explicit column lists in the app, then column-level
 * grants plus an RPC that returns contact details only to the hiring company
 * or an organisation that unlocked the candidate.
 */
export const SENSITIVE_EXPOSED: string[] = [
  "job_seeker_profiles.cv_url@employer",
  "job_seeker_profiles.date_of_birth@employer",
  "job_seeker_profiles.phone@employer",
  "profiles.email@employer",
];
