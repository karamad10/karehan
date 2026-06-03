create type public.employment_type as enum ('full_time','part_time','contract','freelance');
create type public.location_mode as enum ('on_site','remote','hybrid');
create type public.job_status as enum ('active','paused','closed');

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employer_profiles(profile_id) on delete cascade,
  title text not null,
  category text,
  employment_type public.employment_type not null,
  location_mode public.location_mode not null,
  location_text text,
  salary_min int,
  salary_max int,
  salary_currency text,
  salary_period text,
  description text not null,
  application_deadline date not null,
  status public.job_status not null default 'active',
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_employer_idx on public.jobs(employer_id);
create index jobs_search_idx on public.jobs(status, application_deadline, created_at desc);
create index jobs_category_idx on public.jobs(category);

create trigger jobs_set_updated_at before update on public.jobs
  for each row execute function public.set_updated_at();

alter table public.jobs enable row level security;
create policy "read active jobs" on public.jobs for select to authenticated using (status = 'active');
create policy "manage own jobs" on public.jobs for all to authenticated
  using (employer_id = auth.uid()) with check (employer_id = auth.uid());

create policy "read company profiles" on public.employer_profiles
  for select to authenticated using (true);
