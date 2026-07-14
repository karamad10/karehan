-- Marker + expiry support for local/UAT seed data.
--
-- Seeded profiles and jobs carry an explicit test-data flag plus an expiry
-- timestamp. Deleting the seeded auth users cascades through profiles,
-- employer/seeker extensions, jobs, applications, notifications, follows,
-- messages, and related rows.

alter table public.profiles
  add column if not exists is_test_data boolean not null default false,
  add column if not exists test_data_expires_at timestamptz,
  add column if not exists test_data_label text;

alter table public.jobs
  add column if not exists is_test_data boolean not null default false,
  add column if not exists test_data_expires_at timestamptz,
  add column if not exists test_data_label text;

create index if not exists profiles_test_data_expiry_idx
  on public.profiles(test_data_expires_at)
  where is_test_data = true;

create index if not exists jobs_test_data_expiry_idx
  on public.jobs(test_data_expires_at)
  where is_test_data = true;

create schema if not exists extensions;

create or replace function public.cleanup_expired_test_data()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  expired_profile_ids uuid[];
  deleted_jobs int := 0;
  deleted_users int := 0;
begin
  select coalesce(array_agg(id), array[]::uuid[])
    into expired_profile_ids
  from public.profiles
  where is_test_data = true
    and test_data_expires_at is not null
    and test_data_expires_at <= now();

  delete from public.jobs
  where is_test_data = true
    and test_data_expires_at is not null
    and test_data_expires_at <= now()
    and employer_id <> all(expired_profile_ids);
  get diagnostics deleted_jobs = row_count;

  delete from auth.users
  where id = any(expired_profile_ids);
  get diagnostics deleted_users = row_count;

  return jsonb_build_object(
    'deleted_profiles', deleted_users,
    'deleted_jobs', deleted_jobs,
    'ran_at', now()
  );
end;
$$;

revoke all on function public.cleanup_expired_test_data() from public;
grant execute on function public.cleanup_expired_test_data() to service_role;

-- Best-effort daily cleanup in environments with pg_cron enabled. If pg_cron is
-- unavailable, the function above can still be called by a service-role job.
do $$
begin
  begin
    create extension if not exists pg_cron with schema extensions;
  exception
    when others then
      raise notice 'pg_cron unavailable; call public.cleanup_expired_test_data() from a service-role job instead. %', sqlerrm;
  end;

  if exists (
    select 1
    from pg_namespace n
    join pg_proc p on p.pronamespace = n.oid
    where n.nspname = 'cron'
      and p.proname = 'schedule'
  ) then
    begin
      execute $cron$
        select cron.unschedule(jobid)
        from cron.job
        where jobname = 'cleanup-expired-test-data'
      $cron$;
    exception
      when others then
        raise notice 'Could not unschedule existing cleanup-expired-test-data cron job. %', sqlerrm;
    end;

    begin
      execute $cron$
        select cron.schedule(
          'cleanup-expired-test-data',
          '17 3 * * *',
          'select public.cleanup_expired_test_data();'
        )
      $cron$;
    exception
      when others then
        raise notice 'Could not schedule cleanup-expired-test-data cron job. %', sqlerrm;
    end;
  end if;
end;
$$;
