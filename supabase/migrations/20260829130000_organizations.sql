-- Users & Permissions (docs/specs/employer-mobile-app.md, Section 9).
--
-- Until now an employer account WAS a single user: every ownership check in the
-- database read `employer_id = auth.uid()`. This migration introduces a real
-- organization with multiple members and roles.
--
-- ── The key design decision ────────────────────────────────────────────────
-- `organizations.id` IS the existing `employer_profiles.profile_id`. That means
-- every `employer_id` value already stored on jobs, subscriptions, credits,
-- interviews and invites is *already* a valid organization id — no column is
-- re-keyed and no row is rewritten. The only thing that changes is how access
-- is decided: `= auth.uid()` becomes "is a member with the right permission".
--
-- The alternative (adding `organization_id` everywhere and backfilling) would
-- have touched every table, every query, and every index for the same result.

create type public.org_role as enum ('owner', 'admin', 'recruiter', 'hiring_manager', 'viewer');

create table if not exists public.organizations (
  id uuid primary key references public.employer_profiles(profile_id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.org_role not null default 'viewer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index if not exists organization_members_user_idx on public.organization_members(user_id);

drop trigger if exists organization_members_set_updated_at on public.organization_members;
create trigger organization_members_set_updated_at
  before update on public.organization_members
  for each row execute function public.set_updated_at();

-- Per-job access. Only consulted for the `hiring_manager` role, which sees the
-- jobs it is assigned to rather than everything the organization has posted.
create table if not exists public.job_assignments (
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (job_id, user_id)
);
create index if not exists job_assignments_user_idx on public.job_assignments(user_id);


-- ── Permission matrix ──────────────────────────────────────────────────────
-- A table, not a CASE expression, so changing who can do what is a data change.
-- This is the authority; packages/shared/src/org-roles.ts mirrors it for UI
-- gating only and must never be trusted for access control.
create table if not exists public.role_permissions (
  role public.org_role not null,
  permission text not null,
  primary key (role, permission)
);

insert into public.role_permissions (role, permission) values
  -- Owner: everything, including deleting the organization.
  ('owner', 'org.manage_members'), ('owner', 'org.manage_billing'), ('owner', 'org.delete'),
  ('owner', 'jobs.create'), ('owner', 'jobs.edit'), ('owner', 'jobs.delete'),
  ('owner', 'applications.view'), ('owner', 'applications.update'),
  ('owner', 'interviews.manage'), ('owner', 'candidates.search'),
  ('owner', 'branding.manage'), ('owner', 'assessments.manage'), ('owner', 'ai.use'),

  -- Admin: everything except destroying the organization.
  ('admin', 'org.manage_members'), ('admin', 'org.manage_billing'),
  ('admin', 'jobs.create'), ('admin', 'jobs.edit'), ('admin', 'jobs.delete'),
  ('admin', 'applications.view'), ('admin', 'applications.update'),
  ('admin', 'interviews.manage'), ('admin', 'candidates.search'),
  ('admin', 'branding.manage'), ('admin', 'assessments.manage'), ('admin', 'ai.use'),

  -- Recruiter: runs hiring end to end, but cannot touch members or billing.
  ('recruiter', 'jobs.create'), ('recruiter', 'jobs.edit'),
  ('recruiter', 'applications.view'), ('recruiter', 'applications.update'),
  ('recruiter', 'interviews.manage'), ('recruiter', 'candidates.search'),
  ('recruiter', 'assessments.manage'), ('recruiter', 'ai.use'),

  -- Hiring manager: decides on candidates for the jobs they are assigned to.
  -- The per-job narrowing happens in private.can_access_job(), not here.
  ('hiring_manager', 'applications.view'), ('hiring_manager', 'applications.update'),
  ('hiring_manager', 'interviews.manage'),

  -- Viewer: read-only.
  ('viewer', 'applications.view')
on conflict (role, permission) do nothing;

grant select on public.role_permissions to authenticated;
alter table public.role_permissions enable row level security;
drop policy if exists "role permissions readable" on public.role_permissions;
create policy "role permissions readable" on public.role_permissions
  for select to authenticated using (true);


-- ── Backfill: one organization per existing employer, founder as owner ─────
insert into public.organizations (id)
select profile_id from public.employer_profiles
on conflict (id) do nothing;

insert into public.organization_members (organization_id, user_id, role)
select profile_id, profile_id, 'owner' from public.employer_profiles
on conflict (organization_id, user_id) do nothing;

-- Every future employer profile gets the same treatment. A trigger on
-- employer_profiles covers all signup paths at once — there are currently two
-- (handle_new_user and the social-signup role setter) and this way neither has
-- to be edited, nor any path added later.
create or replace function public.create_org_for_employer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.organizations (id) values (new.profile_id)
    on conflict (id) do nothing;
  insert into public.organization_members (organization_id, user_id, role)
    values (new.profile_id, new.profile_id, 'owner')
    on conflict (organization_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists employer_profiles_create_org on public.employer_profiles;
create trigger employer_profiles_create_org
  after insert on public.employer_profiles
  for each row execute function public.create_org_for_employer();


-- ── Access helpers ─────────────────────────────────────────────────────────
-- SECURITY DEFINER so policies can consult membership without every caller
-- needing read access to organization_members.

create or replace function private.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_org and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.org_role_of(p_org uuid)
returns public.org_role language sql stable security definer set search_path = public as $$
  select m.role from public.organization_members m
  where m.organization_id = p_org and m.user_id = (select auth.uid());
$$;

create or replace function private.has_org_permission(p_org uuid, p_permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.organization_members m
    join public.role_permissions rp on rp.role = m.role
    where m.organization_id = p_org
      and m.user_id = (select auth.uid())
      and rp.permission = p_permission
  );
$$;

/**
 * The organization the caller is acting as.
 * Prefers the org that is their own employer profile (the common case: they
 * signed up as an employer), falling back to the earliest one they joined.
 * When an org switcher ships, this becomes "the selected org".
 */
create or replace function private.current_org()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select m.organization_id from public.organization_members m
      where m.user_id = (select auth.uid()) and m.organization_id = (select auth.uid())),
    (select m.organization_id from public.organization_members m
      where m.user_id = (select auth.uid()) order by m.created_at limit 1)
  );
$$;

/**
 * Can the caller act on this job? Organization membership, narrowed to the
 * assigned jobs only when the caller is a hiring manager.
 */
create or replace function private.can_access_job(p_job uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.jobs j
    join public.organization_members m
      on m.organization_id = j.employer_id and m.user_id = (select auth.uid())
    where j.id = p_job
      and (
        m.role <> 'hiring_manager'
        or exists (
          select 1 from public.job_assignments a
          where a.job_id = j.id and a.user_id = (select auth.uid())
        )
      )
  );
$$;

do $$
declare fn text;
begin
  foreach fn in array array[
    'private.is_org_member(uuid)', 'private.org_role_of(uuid)',
    'private.has_org_permission(uuid, text)', 'private.current_org()',
    'private.can_access_job(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated', fn);
  end loop;
end $$;


-- ── Redefine the existing ownership helpers in org terms ───────────────────
-- These already gate the applications, notes, interviews, CV and applicant-
-- profile policies, so redefining them here converts all of those at once.

create or replace function private.owns_application(p_application_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.applications a
    where a.id = p_application_id and private.can_access_job(a.job_id)
  );
$$;

create or replace function private.owns_interview(p_interview_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.interviews i
    join public.applications a on a.id = i.application_id
    where i.id = p_interview_id and private.can_access_job(a.job_id)
  );
$$;


-- ── Policies that check employer_id directly ───────────────────────────────

drop policy if exists "manage own jobs" on public.jobs;
create policy "org reads jobs" on public.jobs
  for select to authenticated
  using (private.is_org_member(employer_id));
create policy "org creates jobs" on public.jobs
  for insert to authenticated
  with check (private.has_org_permission(employer_id, 'jobs.create'));
create policy "org edits jobs" on public.jobs
  for update to authenticated
  using (private.has_org_permission(employer_id, 'jobs.edit') and private.can_access_job(id))
  with check (private.has_org_permission(employer_id, 'jobs.edit'));
create policy "org deletes jobs" on public.jobs
  for delete to authenticated
  using (private.has_org_permission(employer_id, 'jobs.delete'));

drop policy if exists "manage own job skills" on public.job_skills;
create policy "org reads job skills" on public.job_skills
  for select to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and private.is_org_member(j.employer_id)));
create policy "org writes job skills" on public.job_skills
  for all to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and private.has_org_permission(j.employer_id, 'jobs.edit')))
  with check (exists (select 1 from public.jobs j where j.id = job_id and private.has_org_permission(j.employer_id, 'jobs.edit')));

drop policy if exists "employer reads applicants" on public.applications;
create policy "employer reads applicants" on public.applications
  for select to authenticated
  using (private.can_access_job(job_id));

drop policy if exists "employer updates applicant status" on public.applications;
create policy "employer updates applicant status" on public.applications
  for update to authenticated
  using (
    private.can_access_job(job_id)
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and private.has_org_permission(j.employer_id, 'applications.update')
    )
  );

drop policy if exists "own employer read" on public.employer_profiles;
create policy "own employer read" on public.employer_profiles
  for select to authenticated
  using (private.is_org_member(profile_id));

drop policy if exists "own employer write" on public.employer_profiles;
create policy "own employer write" on public.employer_profiles
  for all to authenticated
  using (private.has_org_permission(profile_id, 'branding.manage'))
  with check (private.has_org_permission(profile_id, 'branding.manage'));

drop policy if exists "employer reads own credits" on public.employer_credits;
create policy "employer reads own credits" on public.employer_credits
  for select to authenticated
  using (private.is_org_member(employer_id));

drop policy if exists "own subscription read" on public.subscriptions;
create policy "own subscription read" on public.subscriptions
  for select to authenticated
  using (private.is_org_member(employer_id));

drop policy if exists "employer reads own invites" on public.job_invites;
create policy "employer reads own invites" on public.job_invites
  for select to authenticated
  using (private.is_org_member(employer_id));

drop policy if exists "employer sends invites" on public.job_invites;
create policy "employer sends invites" on public.job_invites
  for insert to authenticated
  with check (private.has_org_permission(employer_id, 'candidates.search'));


-- ── Membership + assignment RLS ────────────────────────────────────────────

grant select on public.organizations to authenticated;
alter table public.organizations enable row level security;
drop policy if exists "members read own org" on public.organizations;
create policy "members read own org" on public.organizations
  for select to authenticated using (private.is_org_member(id));

grant select, insert, update, delete on public.organization_members to authenticated;
alter table public.organization_members enable row level security;

drop policy if exists "members read the roster" on public.organization_members;
create policy "members read the roster" on public.organization_members
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "admins manage the roster" on public.organization_members;
create policy "admins manage the roster" on public.organization_members
  for all to authenticated
  using (private.has_org_permission(organization_id, 'org.manage_members'))
  with check (private.has_org_permission(organization_id, 'org.manage_members'));

grant select, insert, delete on public.job_assignments to authenticated;
alter table public.job_assignments enable row level security;

drop policy if exists "members read assignments" on public.job_assignments;
create policy "members read assignments" on public.job_assignments
  for select to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and private.is_org_member(j.employer_id)));

drop policy if exists "editors manage assignments" on public.job_assignments;
create policy "editors manage assignments" on public.job_assignments
  for all to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and private.has_org_permission(j.employer_id, 'jobs.edit')))
  with check (exists (select 1 from public.jobs j where j.id = job_id and private.has_org_permission(j.employer_id, 'jobs.edit')));


-- ── Guard rails ────────────────────────────────────────────────────────────
-- An organization must always keep at least one owner, or it becomes
-- unadministrable: nobody could invite, promote, or remove anyone again.
create or replace function public.guard_last_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := coalesce(old.organization_id, new.organization_id);
  v_owners integer;
begin
  if tg_op = 'UPDATE' and old.role = 'owner' and new.role = 'owner' then
    return new;
  end if;
  if old.role <> 'owner' then
    return coalesce(new, old);
  end if;

  select count(*) into v_owners
  from public.organization_members
  where organization_id = v_org and role = 'owner';

  if v_owners <= 1 then
    raise exception 'an organization must keep at least one owner'
      using errcode = 'check_violation';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists organization_members_guard_last_owner on public.organization_members;
create trigger organization_members_guard_last_owner
  before update or delete on public.organization_members
  for each row execute function public.guard_last_owner();
