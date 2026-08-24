-- Guided questionnaire + on-demand match support.
-- intent_answers: the raw questionnaire answers (drives both matching intent and
--   the CV draft; lets the app re-populate the form).
-- last_manual_match_at: rate-limits the "Show me jobs now" button to once / 7 days.
alter table public.job_seeker_profiles
  add column intent_answers jsonb,
  add column last_manual_match_at timestamptz;

alter table public.employer_profiles
  add column intent_answers jsonb,
  add column last_manual_match_at timestamptz;
