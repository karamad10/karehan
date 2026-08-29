-- Interview Center (docs/specs/employer-mobile-app.md, Section 5).
--
-- Backs the spec's "Today's Interviews" list (GET /interviews?date=today,
-- sorted by time ascending) plus Interview Feedback and Candidate Evaluation
-- Forms. "Teams Integration" is modelled here only as `meeting_url` — the
-- actual Microsoft Teams/Graph link creation is NOT implemented (no tenant or
-- app registration exists yet); the app opens whatever URL is stored.

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 45 check (duration_minutes between 5 and 480),
  mode text not null default 'video' check (mode in ('video', 'phone', 'on_site')),
  location text,
  meeting_url text,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'canceled', 'no_show')),
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The "today's interviews" read path: employer + time window, time ascending.
create index if not exists interviews_employer_time_idx
  on public.interviews(employer_id, scheduled_at);
create index if not exists interviews_application_idx
  on public.interviews(application_id);

drop trigger if exists interviews_set_updated_at on public.interviews;
create trigger interviews_set_updated_at
  before update on public.interviews
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.interviews to authenticated;
alter table public.interviews enable row level security;

-- Seekers need to see interviews booked against their own applications.
create or replace function private.is_application_seeker(p_application_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.applications a
    where a.id = p_application_id and a.seeker_id = (select auth.uid())
  );
$$;
revoke execute on function private.is_application_seeker(uuid) from public, anon;
grant execute on function private.is_application_seeker(uuid) to authenticated;

drop policy if exists "interviews readable by both sides" on public.interviews;
create policy "interviews readable by both sides" on public.interviews
  for select to authenticated
  using (
    private.owns_application(application_id)
    or private.is_application_seeker(application_id)
  );

-- Only the employer who owns the job schedules, reschedules, or cancels.
drop policy if exists "employer schedules interviews" on public.interviews;
create policy "employer schedules interviews" on public.interviews
  for insert to authenticated
  with check (employer_id = (select auth.uid()) and private.owns_application(application_id));

drop policy if exists "employer updates interviews" on public.interviews;
create policy "employer updates interviews" on public.interviews
  for update to authenticated
  using (private.owns_application(application_id))
  with check (employer_id = (select auth.uid()) and private.owns_application(application_id));

drop policy if exists "employer deletes interviews" on public.interviews;
create policy "employer deletes interviews" on public.interviews
  for delete to authenticated
  using (private.owns_application(application_id));


-- ── Candidate evaluation form ──────────────────────────────────────────────
-- One structured evaluation per interview, employer-only (never visible to the
-- candidate — hence a separate table rather than columns on `interviews`,
-- which seekers can read).

create table if not exists public.interview_feedback (
  interview_id uuid primary key references public.interviews(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  rating integer check (rating between 1 and 5),
  recommendation text check (recommendation in ('strong_yes', 'yes', 'no', 'strong_no')),
  strengths text check (char_length(strengths) <= 5000),
  concerns text check (char_length(concerns) <= 5000),
  body text check (char_length(body) <= 5000),
  updated_at timestamptz not null default now()
);

drop trigger if exists interview_feedback_set_updated_at on public.interview_feedback;
create trigger interview_feedback_set_updated_at
  before update on public.interview_feedback
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.interview_feedback to authenticated;
alter table public.interview_feedback enable row level security;

create or replace function private.owns_interview(p_interview_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.interviews i
    join public.applications a on a.id = i.application_id
    join public.jobs j on j.id = a.job_id
    where i.id = p_interview_id and j.employer_id = (select auth.uid())
  );
$$;
revoke execute on function private.owns_interview(uuid) from public, anon;
grant execute on function private.owns_interview(uuid) to authenticated;

drop policy if exists "employer manages interview feedback" on public.interview_feedback;
create policy "employer manages interview feedback" on public.interview_feedback
  for all to authenticated
  using (private.owns_interview(interview_id))
  with check (employer_id = (select auth.uid()) and private.owns_interview(interview_id));


-- ── Notify the candidate when an interview is scheduled ────────────────────
create or replace function public.notify_interview_scheduled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seeker_id uuid;
  v_title text;
begin
  select a.seeker_id, j.title into v_seeker_id, v_title
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = new.application_id;

  if v_seeker_id is null then
    return new;
  end if;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_seeker_id,
    'interview_scheduled',
    'Interview scheduled',
    coalesce(v_title, 'Your application') || ' · ' ||
      to_char(new.scheduled_at at time zone 'UTC', 'Mon DD, HH24:MI') || ' UTC',
    jsonb_build_object('interviewId', new.id, 'applicationId', new.application_id)
  );

  return new;
end;
$$;

drop trigger if exists interviews_notify_scheduled on public.interviews;
create trigger interviews_notify_scheduled
  after insert on public.interviews
  for each row execute function public.notify_interview_scheduled();
