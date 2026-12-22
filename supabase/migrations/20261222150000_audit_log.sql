-- B3 · Audit log of admin and security actions (pre-launch register K122).
--
-- One append-only table answers "who did what, and when". Rows are written by
-- database triggers, so no screen can forget to log, plus a few events logged
-- by code that has no row to hang a trigger on (CV opens, test-data purges).
--
-- Who did it:
--   - a signed-in user acting through the API: auth.uid()
--   - the admin site, which writes with the service key: the admin's id in the
--     x-audit-actor request header (only trusted when the caller is the service
--     role, which only our servers hold), with x-audit-ip / x-audit-ua
--   - anything else (cron, migrations): no actor, role 'system'
--
-- Personal data: before/after hold only the changed flags (status, role,
-- verified…), never names, emails or CV contents, and actor/target are bare
-- ids with no foreign key. So an account deletion still works, and its rows
-- keep only the id. Rows are kept for 2 years.

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_role text not null,
  action text not null,
  target_type text not null,
  target_id text,
  before jsonb,
  after jsonb,
  ip text,
  user_agent text
);

comment on table public.audit_log is
  'B3: append-only record of admin and security actions. Read by the admin Activity page; kept 2 years.';

create index audit_log_at on public.audit_log (at desc);
create index audit_log_actor on public.audit_log (actor_id, at desc);
create index audit_log_action on public.audit_log (action, at desc);
create index audit_log_target on public.audit_log (target_type, target_id, at desc);

alter table public.audit_log enable row level security;
-- No policies: app users can't read it. The admin site reads with the service
-- role. Nobody may change or remove a row, the service role included.
revoke all on public.audit_log from anon, authenticated;
revoke update, delete, truncate on public.audit_log from service_role;
grant select, insert on public.audit_log to service_role;

-- Even the table owner can't rewrite history; only the 2-year clean-up may delete.
create or replace function private.audit_log_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and coalesce(current_setting('talentsouq.audit_retention', true), '') = 'on' then
    return old;
  end if;
  raise exception 'audit_log is append-only' using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function private.audit_log_immutable();

create or replace function private.audit_log_no_truncate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log is append-only' using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_no_truncate();

-- ── Who is acting ──────────────────────────────────────────────────────────
create or replace function private.audit_header(p_name text)
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(left(coalesce(current_setting('request.headers', true), '{}')::json ->> p_name, 300), '');
$$;

create or replace function private.audit_actor()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v text;
begin
  if auth.uid() is not null then
    return auth.uid();
  end if;
  if auth.role() = 'service_role' then
    v := private.audit_header('x-audit-actor');
    if v ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return v::uuid;
    end if;
  end if;
  return null;
end;
$$;

-- Insert one row, working out actor, role, IP and device from the request.
create or replace function private.audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_before jsonb default null,
  p_after jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.audit_actor();
  v_role text;
  v_service boolean := auth.role() = 'service_role';
begin
  if v_actor is not null then
    select case when p.role = 'admin' then 'admin:' || coalesce(p.admin_role::text, 'viewer') else p.role::text end
      into v_role
    from public.profiles p where p.id = v_actor;
  end if;
  v_role := coalesce(v_role, case when v_service then 'service' when v_actor is not null then 'user' else 'system' end);

  insert into public.audit_log (actor_id, actor_role, action, target_type, target_id, before, after, ip, user_agent)
  values (
    v_actor, v_role, p_action, p_target_type, p_target_id, p_before, p_after,
    case when v_service then private.audit_header('x-audit-ip')
         else split_part(coalesce(private.audit_header('x-forwarded-for'), ''), ',', 1) end,
    case when v_service then private.audit_header('x-audit-ua') else private.audit_header('user-agent') end
  );
end;
$$;

revoke all on function private.audit_header(text) from public, anon, authenticated;
revoke all on function private.audit_actor() from public, anon, authenticated;
revoke all on function private.audit(text, text, text, jsonb, jsonb) from public, anon, authenticated;

-- ── What gets logged ───────────────────────────────────────────────────────

-- People: suspended / reactivated, role changes, admin role changes, demo flag.
create or replace function private.audit_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.audit('account.deleted', 'user', old.id::text, jsonb_build_object('role', old.role), null);
    return old;
  end if;
  if new.status is distinct from old.status then
    perform private.audit(
      case when new.status = 'suspended' then 'user.suspended' else 'user.reactivated' end,
      'user', new.id::text, jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  if new.role is distinct from old.role then
    perform private.audit('user.role_changed', 'user', new.id::text,
      jsonb_build_object('role', old.role), jsonb_build_object('role', new.role));
  end if;
  if new.admin_role is distinct from old.admin_role then
    perform private.audit('admin.role_changed', 'user', new.id::text,
      jsonb_build_object('admin_role', old.admin_role), jsonb_build_object('admin_role', new.admin_role));
  end if;
  if new.is_demo is distinct from old.is_demo then
    perform private.audit('user.demo_flag_changed', 'user', new.id::text,
      jsonb_build_object('is_demo', old.is_demo), jsonb_build_object('is_demo', new.is_demo));
  end if;
  return new;
end;
$$;

create trigger audit_profiles
  after update of status, role, admin_role, is_demo or delete on public.profiles
  for each row execute function private.audit_profiles();

-- Employer verification.
create or replace function private.audit_employer_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.license_verified is distinct from old.license_verified then
    perform private.audit(
      case when new.license_verified then 'employer.verified' else 'employer.unverified' end,
      'employer', new.profile_id::text,
      jsonb_build_object('license_verified', old.license_verified), jsonb_build_object('license_verified', new.license_verified));
  end if;
  if new.email_domain_verified is distinct from old.email_domain_verified then
    perform private.audit('employer.email_domain_verification_changed', 'employer', new.profile_id::text,
      jsonb_build_object('email_domain_verified', old.email_domain_verified),
      jsonb_build_object('email_domain_verified', new.email_domain_verified));
  end if;
  return new;
end;
$$;

create trigger audit_employer_verification
  after update of license_verified, email_domain_verified on public.employer_profiles
  for each row execute function private.audit_employer_verification();

-- Jobs: hidden / shown by a moderator always; status changes and deletes only
-- when someone other than the job's own employer does it.
create or replace function private.audit_jobs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := private.audit_actor();
begin
  if tg_op = 'DELETE' then
    if v_actor is distinct from old.employer_id then
      perform private.audit('job.deleted', 'job', old.id::text, jsonb_build_object('status', old.status), null);
    end if;
    return old;
  end if;
  if new.hidden_by_admin is distinct from old.hidden_by_admin then
    perform private.audit(
      case when new.hidden_by_admin then 'job.hidden' else 'job.unhidden' end,
      'job', new.id::text,
      jsonb_build_object('hidden_by_admin', old.hidden_by_admin),
      jsonb_build_object('hidden_by_admin', new.hidden_by_admin, 'reason', new.moderation_reason));
  end if;
  if new.status is distinct from old.status and v_actor is distinct from new.employer_id then
    perform private.audit('job.status_changed', 'job', new.id::text,
      jsonb_build_object('status', old.status), jsonb_build_object('status', new.status));
  end if;
  return new;
end;
$$;

create trigger audit_jobs
  after update of hidden_by_admin, status or delete on public.jobs
  for each row execute function private.audit_jobs();

-- Reports: the moderator's decision.
create or replace function private.audit_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    perform private.audit('report.' || new.status, 'report', new.id::text,
      jsonb_build_object('status', old.status),
      jsonb_build_object('status', new.status, 'target_type', new.target_type, 'target_id', new.target_id));
  end if;
  return new;
end;
$$;

create trigger audit_reports
  after update of status on public.content_reports
  for each row execute function private.audit_reports();

-- App settings: maintenance, versions, feature switches, prices.
create or replace function private.audit_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.value is not distinct from old.value then
    return new;
  end if;
  perform private.audit('setting.changed', 'setting', new.key,
    case when tg_op = 'UPDATE' then jsonb_build_object('value', old.value) end,
    jsonb_build_object('value', new.value));
  return new;
end;
$$;

create trigger audit_settings
  after insert or update on public.app_settings
  for each row execute function private.audit_settings();

-- Announcements sent to app users.
create or replace function private.audit_broadcasts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.audit('broadcast.sent', 'broadcast', new.id::text, null,
    jsonb_build_object('segment', new.segment, 'title', new.title));
  return new;
end;
$$;

create trigger audit_broadcasts
  after insert on public.broadcasts
  for each row execute function private.audit_broadcasts();

revoke all on function private.audit_profiles() from public, anon, authenticated;
revoke all on function private.audit_employer_verification() from public, anon, authenticated;
revoke all on function private.audit_jobs() from public, anon, authenticated;
revoke all on function private.audit_reports() from public, anon, authenticated;
revoke all on function private.audit_settings() from public, anon, authenticated;
revoke all on function private.audit_broadcasts() from public, anon, authenticated;
revoke all on function private.audit_log_immutable() from public, anon, authenticated;
revoke all on function private.audit_log_no_truncate() from public, anon, authenticated;

-- Events from code (CV opens from the cv-access function, test-data purges
-- from the admin site). Service role only; actor from the header or p_actor.
create or replace function public.log_audit_event(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_after jsonb default null,
  p_actor uuid default null,
  p_ip text default null,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := coalesce(p_actor, private.audit_actor());
  v_role text;
begin
  select case when p.role = 'admin' then 'admin:' || coalesce(p.admin_role::text, 'viewer') else p.role::text end
    into v_role
  from public.profiles p where p.id = v_actor;
  insert into public.audit_log (actor_id, actor_role, action, target_type, target_id, after, ip, user_agent)
  values (v_actor, coalesce(v_role, 'service'), p_action, p_target_type, p_target_id, p_after,
          coalesce(p_ip, private.audit_header('x-audit-ip')), coalesce(p_user_agent, private.audit_header('x-audit-ua')));
end;
$$;

revoke all on function public.log_audit_event(text, text, text, jsonb, uuid, text, text) from public, anon, authenticated;
grant execute on function public.log_audit_event(text, text, text, jsonb, uuid, text, text) to service_role;

-- ── Keep 2 years ───────────────────────────────────────────────────────────
create or replace function private.purge_old_audit_log()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('talentsouq.audit_retention', 'on', true);
  delete from public.audit_log where at < now() - interval '2 years';
end;
$$;

revoke all on function private.purge_old_audit_log() from public, anon, authenticated;

select cron.schedule('cleanup-audit-log', '37 3 * * *', $$select private.purge_old_audit_log()$$);
