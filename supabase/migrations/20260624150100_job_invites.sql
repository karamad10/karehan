-- Employer → seeker invitations + a seeker directory employers can browse.
-- Product decision: all seekers are searchable by employers (CV access stays
-- gated to applicants — not broadened here).

-- 1) Seeker directory: let any employer read seeker profiles + their details.
-- A SECURITY DEFINER helper reads the caller's role WITHOUT triggering RLS — a
-- plain `exists (select … from profiles …)` inside a profiles policy recurses
-- infinitely (Postgres error 42P17).
create or replace function public.is_employer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'employer');
$$;

create policy "employers browse seeker profiles" on public.profiles
  for select to authenticated using (role = 'job_seeker' and public.is_employer());

create policy "employers browse seeker details" on public.job_seeker_profiles
  for select to authenticated using (public.is_employer());

create policy "employers browse seeker experience" on public.work_experience
  for select to authenticated using (public.is_employer());

create policy "employers browse seeker education" on public.education
  for select to authenticated using (public.is_employer());

create policy "employers browse seeker skills link" on public.job_seeker_skills
  for select to authenticated using (public.is_employer());

-- Custom skill names linked to any seeker (predefined skills are already public).
create policy "employers read seeker skill names" on public.skills
  for select to authenticated using (
    public.is_employer()
    and exists (select 1 from public.job_seeker_skills jss where jss.skill_id = skills.id));

-- 2) Invites table.
create table public.job_invites (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  employer_id uuid not null references public.employer_profiles(profile_id) on delete cascade,
  seeker_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  message text,
  status text not null default 'sent' check (status in ('sent','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, seeker_id)
);
create index job_invites_seeker_idx on public.job_invites(seeker_id, created_at desc);
create index job_invites_employer_idx on public.job_invites(employer_id, created_at desc);

create trigger job_invites_set_updated_at before update on public.job_invites
  for each row execute function public.set_updated_at();

alter table public.job_invites enable row level security;

-- Employer creates invites only for their own jobs.
create policy "employer sends invites" on public.job_invites
  for insert to authenticated with check (
    employer_id = auth.uid()
    and exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));
create policy "employer reads own invites" on public.job_invites
  for select to authenticated using (employer_id = auth.uid());
-- Seeker sees and responds to invites addressed to them.
create policy "seeker reads own invites" on public.job_invites
  for select to authenticated using (seeker_id = auth.uid());
create policy "seeker responds to invites" on public.job_invites
  for update to authenticated using (seeker_id = auth.uid()) with check (seeker_id = auth.uid());

-- A seeker may only change the status, never reassign the invite.
create or replace function public.guard_invite_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from old.employer_id then
    new.job_id := old.job_id;
    new.employer_id := old.employer_id;
    new.seeker_id := old.seeker_id;
    new.message := old.message;
  end if;
  return new;
end; $$;
create trigger job_invites_guard_update before update on public.job_invites
  for each row execute function public.guard_invite_update();

-- 3) Notify the seeker (SECURITY DEFINER; clients can't insert notifications).
create or replace function public.notify_invite_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare cn text; jt text;
begin
  select ep.company_name, j.title into cn, jt
    from public.jobs j join public.employer_profiles ep on ep.profile_id = j.employer_id
    where j.id = new.job_id;
  insert into public.notifications (user_id, type, title, body, data)
  values (new.seeker_id, 'invite_received', 'You''re invited to apply',
          coalesce(cn,'An employer') || ' invited you to apply for ' || coalesce(jt,'a role') || '.',
          jsonb_build_object('jobId', new.job_id, 'inviteId', new.id));
  return new;
end; $$;
create trigger job_invites_notify after insert on public.job_invites
  for each row execute function public.notify_invite_received();
