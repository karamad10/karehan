-- CV Match (job seekers) and Quick Hire (employers), Phase 2 (2026-12-02).
--
-- Both are behind admin switches in app_settings, off by default, and both rank
-- with the shared match score (supabase/functions/_shared/match-score.ts) whose
-- weights live here too, so the admin can change them without a release.

insert into public.app_settings (key, value) values
  ('cv_match_enabled', 'false'::jsonb),
  ('quick_hire_enabled', 'false'::jsonb),
  -- Off = every employer plan (Free included, within its search credits).
  ('quick_hire_paid_only', 'false'::jsonb),
  ('match_weights', '{"skills":40,"qualifications":20,"location_visa":15,"salary":15,"activity":10}'::jsonb)
on conflict (key) do nothing;

-- The seeker's consent to AI reading their CV, asked once before the first CV Match.
alter table public.job_seeker_profiles
  add column if not exists ai_cv_consent_at timestamptz;

-- What the AI read from a CV. Kept so a re-rank after the seeker corrects a
-- detail needs no second AI call, and so CV reads can be rate-limited and
-- reviewed. Holds no file: the CV stays in the `cvs` bucket.
create table if not exists public.cv_extractions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  file_path text not null,
  extracted jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

create index if not exists cv_extractions_profile_created
  on public.cv_extractions (profile_id, created_at desc);

alter table public.cv_extractions enable row level security;

-- The seeker reads their own; only the Edge Function (service role) writes.
create policy "own cv extractions" on public.cv_extractions
  for select to authenticated using (profile_id = (select auth.uid()));

-- Deleting the account deletes these with the profile (cascade above).
comment on table public.cv_extractions is
  'AI readings of a seeker''s CV for CV Match. Written by the cv-match Edge Function only.';
