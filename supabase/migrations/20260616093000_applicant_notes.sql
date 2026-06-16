-- Private per-applicant notes for employers. One free-text note per application,
-- visible only to the employer who owns the job. Surfaced in the applicant
-- detail screen (app/(employer)/applicant.tsx via src/applications/useApplicantNote).

create table if not exists public.application_notes (
  application_id uuid primary key references public.applications(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) <= 5000),
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.application_notes to authenticated;

alter table public.application_notes enable row level security;

-- Only the employer who owns the job behind this application may touch its note.
create or replace function private.owns_application(p_application_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.id = p_application_id
      and j.employer_id = auth.uid()
  );
$$;

drop policy if exists "employer reads own applicant notes" on public.application_notes;
create policy "employer reads own applicant notes" on public.application_notes
  for select to authenticated
  using (private.owns_application(application_id));

drop policy if exists "employer writes own applicant notes" on public.application_notes;
create policy "employer writes own applicant notes" on public.application_notes
  for insert to authenticated
  with check (employer_id = auth.uid() and private.owns_application(application_id));

drop policy if exists "employer updates own applicant notes" on public.application_notes;
create policy "employer updates own applicant notes" on public.application_notes
  for update to authenticated
  using (private.owns_application(application_id))
  with check (employer_id = auth.uid() and private.owns_application(application_id));

drop policy if exists "employer deletes own applicant notes" on public.application_notes;
create policy "employer deletes own applicant notes" on public.application_notes
  for delete to authenticated
  using (private.owns_application(application_id));
