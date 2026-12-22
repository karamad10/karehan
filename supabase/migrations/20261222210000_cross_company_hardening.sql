-- B10: closes what the cross-company tests found
-- (supabase/tests/cross-company.integration.test.ts).

------------------------------------------------------------------------------
-- 1. Teams: people join only by accepting an invitation, and only an owner can
--    make, change or remove an owner.
------------------------------------------------------------------------------
drop policy if exists "admins manage the roster" on public.organization_members;

create policy "admins change roles" on public.organization_members
  for update to authenticated
  using (
    private.has_org_permission(organization_id, 'org.manage_members')
    and (role <> 'owner' or private.org_role_of(organization_id) = 'owner')
  )
  with check (
    private.has_org_permission(organization_id, 'org.manage_members')
    and (role <> 'owner' or private.org_role_of(organization_id) = 'owner')
  );

create policy "admins remove members" on public.organization_members
  for delete to authenticated
  using (
    private.has_org_permission(organization_id, 'org.manage_members')
    and (role <> 'owner' or private.org_role_of(organization_id) = 'owner')
  );

-- The role is the only thing about a membership that can be edited.
revoke insert, update on public.organization_members from anon, authenticated;
grant update (role) on public.organization_members to authenticated;

------------------------------------------------------------------------------
-- 2. Profiles: the email is the sign-in email, and test-data marks are ours.
------------------------------------------------------------------------------
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('service_role', 'postgres') then
    new.role := old.role;
    new.status := old.status;
    new.is_demo := old.is_demo;
    new.admin_role := old.admin_role;
    new.email := old.email;
    new.created_at := old.created_at;
    new.is_test_data := old.is_test_data;
    new.test_data_label := old.test_data_label;
    new.test_data_expires_at := old.test_data_expires_at;
  end if;
  return new;
end;
$$;

-- With the email locked, a confirmed change of sign-in email has to follow by itself.
create or replace function private.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke execute on function private.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

------------------------------------------------------------------------------
-- 3. CVs: a candidate's CV is a file in their own folder. And the once-a-day
--    limit on manual matching can't be reset from the app.
------------------------------------------------------------------------------
create or replace function private.guard_seeker_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if nullif(btrim(new.cv_url), '') is not null
       and (tg_op = 'INSERT' or new.cv_url is distinct from old.cv_url)
       and (new.cv_url not like new.profile_id::text || '/%' or new.cv_url like '%..%') then
      raise exception 'A CV has to be a file you uploaded yourself' using errcode = '42501';
    end if;
    new.last_manual_match_at := case when tg_op = 'UPDATE' then old.last_manual_match_at end;
  end if;
  return new;
end;
$$;
create trigger job_seeker_profiles_guard_columns
  before insert or update on public.job_seeker_profiles
  for each row execute function private.guard_seeker_columns();

create or replace function private.guard_employer_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.last_manual_match_at := case when tg_op = 'UPDATE' then old.last_manual_match_at end;
  end if;
  return new;
end;
$$;
create trigger employer_profiles_guard_columns
  before insert or update on public.employer_profiles
  for each row execute function private.guard_employer_columns();

------------------------------------------------------------------------------
-- 4. Applications start as "submitted", now, and only on an open job.
------------------------------------------------------------------------------
create or replace function private.guard_application_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- No signed-in user means the server itself (service role, seed).
  if auth.uid() is null then
    return new;
  end if;
  if not exists (
    select 1 from public.jobs j
     where j.id = new.job_id
       and j.status = 'active'
       and not j.hidden_by_admin
       and private.demo_visible(j.employer_id, auth.uid())
  ) then
    raise exception 'This job is no longer open for applications' using errcode = 'check_violation';
  end if;
  new.status := 'submitted';
  new.ai_acknowledged_at := null;
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function private.guard_application_insert() from public, anon, authenticated;
create trigger applications_guard_insert
  before insert on public.applications
  for each row execute function private.guard_application_insert();

------------------------------------------------------------------------------
-- 5. Jobs: the posting date and the test-data mark aren't the employer's to set.
------------------------------------------------------------------------------
create or replace function private.guard_job_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.created_at := now();
      new.is_test_data := false;
      new.test_data_label := null;
      new.test_data_expires_at := null;
    else
      new.created_at := old.created_at;
      new.is_test_data := old.is_test_data;
      new.test_data_label := old.test_data_label;
      new.test_data_expires_at := old.test_data_expires_at;
    end if;
  end if;
  return new;
end;
$$;
create trigger jobs_guard_columns
  before insert or update on public.jobs
  for each row execute function private.guard_job_columns();

------------------------------------------------------------------------------
-- 6. Assessments go only to someone who applied to this company.
------------------------------------------------------------------------------
create or replace function private.applied_to_org(p_org uuid, p_seeker uuid, p_application uuid)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
     where j.employer_id = p_org
       and a.seeker_id = p_seeker
       and (p_application is null or a.id = p_application)
  );
$$;
revoke execute on function private.applied_to_org(uuid, uuid, uuid) from public, anon;
grant execute on function private.applied_to_org(uuid, uuid, uuid) to authenticated;

drop policy "org sends assessments" on public.assessments;
create policy "org sends assessments" on public.assessments
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'assessments.manage')
    and private.applied_to_org(organization_id, seeker_id, application_id)
  );

-- Who an assessment is for never changes once it is sent.
revoke update on public.assessments from anon, authenticated;
grant update (status, score, max_score, result_url, completed_at) on public.assessments to authenticated;

------------------------------------------------------------------------------
-- 7. A suspended account is stopped by the server, not only by the app's
--    "suspended" screen. PostgREST runs this before every API request.
--    Still allowed: reading profiles (the app needs its own status to show the
--    screen), the app status check, and deleting the account.
------------------------------------------------------------------------------
create or replace function private.account_active(p_user uuid)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select not exists (select 1 from public.profiles where id = p_user and status = 'suspended');
$$;
revoke execute on function private.account_active(uuid) from public, anon;
grant execute on function private.account_active(uuid) to authenticated;

create or replace function public.check_request()
returns void
language plpgsql
stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_path text := coalesce(current_setting('request.path', true), '');
  v_method text := coalesce(current_setting('request.method', true), '');
begin
  if v_uid is null or private.account_active(v_uid) then
    return;
  end if;
  if (v_method in ('GET', 'HEAD') and v_path ~ '(^|/)profiles$')
     or v_path ~ '(^|/)rpc/(get_app_status|delete_own_account)$' then
    return;
  end if;
  raise exception 'account_suspended' using errcode = 'PT403', hint = 'Contact support.';
end;
$$;
revoke execute on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.check_request';
notify pgrst, 'reload config';

-- A suspended employer isn't an employer: closes the candidate directory too.
create or replace function public.is_employer()
returns boolean
language sql
stable security definer
set search_path = 'public'
as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and role = 'employer' and status <> 'suspended'
  );
$$;

-- Files don't go through PostgREST, so storage gets its own rule.
create policy "suspended accounts have no file access" on storage.objects
  as restrictive for all to authenticated
  using ((select private.account_active((select auth.uid()))))
  with check ((select private.account_active((select auth.uid()))));

------------------------------------------------------------------------------
-- 8. Housekeeping: an internal helper nobody should be able to call.
------------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;
