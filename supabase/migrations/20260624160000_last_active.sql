-- Tracks when a user last opened/used the app, so the employer candidate
-- directory can surface active, well-matched seekers first. Updated by the
-- client (own-profile update RLS already allows it); readable by employers via
-- the existing directory policies.
alter table public.profiles
  add column if not exists last_active_at timestamptz;

create index if not exists profiles_last_active_idx on public.profiles(last_active_at desc nulls last);
