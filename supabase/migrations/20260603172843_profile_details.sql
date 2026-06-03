alter table public.job_seeker_profiles
  add column linkedin_url text,
  add column website_url text,
  add column github_url text;

alter table public.employer_profiles
  add column description text,
  add column contact_name text,
  add column contact_email text,
  add column contact_phone text;

create table public.work_experience (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  title text not null,
  company text not null,
  start_date date not null,
  end_date date,
  is_current boolean not null default false,
  description text,
  created_at timestamptz not null default now()
);
create index work_experience_profile_idx on public.work_experience(profile_id);

create table public.education (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  institution text not null,
  degree text,
  field_of_study text,
  start_year int,
  end_year int,
  description text,
  created_at timestamptz not null default now()
);
create index education_profile_idx on public.education(profile_id);

alter table public.work_experience enable row level security;
alter table public.education enable row level security;

create policy "own experience" on public.work_experience
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "own education" on public.education
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
