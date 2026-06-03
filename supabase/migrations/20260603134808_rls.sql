alter table public.profiles enable row level security;
alter table public.job_seeker_profiles enable row level security;
alter table public.employer_profiles enable row level security;

-- profiles: a user can read and update only their own row
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id);
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- extension tables: owner-only access
create policy "own seeker read" on public.job_seeker_profiles
  for select using (auth.uid() = profile_id);
create policy "own seeker write" on public.job_seeker_profiles
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "own employer read" on public.employer_profiles
  for select using (auth.uid() = profile_id);
create policy "own employer write" on public.employer_profiles
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
