create type public.application_status as enum ('submitted','under_review','shortlisted','rejected','hired');

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  seeker_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  cover_letter text,
  status public.application_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, seeker_id)
);
create index applications_job_idx on public.applications(job_id);
create index applications_seeker_idx on public.applications(seeker_id);

create trigger applications_set_updated_at before update on public.applications
  for each row execute function public.set_updated_at();

alter table public.applications enable row level security;

create policy "seeker reads own applications" on public.applications
  for select to authenticated using (seeker_id = auth.uid());
create policy "seeker applies" on public.applications
  for insert to authenticated with check (seeker_id = auth.uid());
create policy "seeker withdraws submitted" on public.applications
  for delete to authenticated using (seeker_id = auth.uid() and status = 'submitted');
create policy "employer reads applicants" on public.applications
  for select to authenticated using (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));
create policy "employer updates applicant status" on public.applications
  for update to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()))
  with check (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));

create or replace function public.guard_application_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from old.seeker_id then
    new.job_id := old.job_id;
    new.seeker_id := old.seeker_id;
    new.cover_letter := old.cover_letter;
  end if;
  return new;
end; $$;
create trigger applications_guard_update before update on public.applications
  for each row execute function public.guard_application_update();
