-- Production monitoring (launch readiness PR 9).
--
-- ops_events: failures written by the Edge Functions (withOps wrapper) and
-- email bounces/complaints from resend-webhook. No user data: messages and
-- small detail objects only. Kept 30 days.
--
-- ops_health(): one read-only summary for the ops-health Edge Function, which
-- the external monitor calls every 10 minutes. Service role only.

create table if not exists public.ops_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source text not null,
  level text not null default 'error' check (level in ('error', 'warn')),
  message text not null,
  detail jsonb not null default '{}'::jsonb
);

create index if not exists ops_events_created_at_idx on public.ops_events (created_at desc);

alter table public.ops_events enable row level security;
-- No policies: only the service role (Edge Functions, admin server) reads or writes.
revoke all on public.ops_events from anon, authenticated;

create or replace function public.ops_health()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  fn_errors jsonb;
  failed_cron jsonb;
  http_failures int;
  bounces int;
  complaints int;
  stuck_embeddings int;
begin
  select coalesce(jsonb_object_agg(source, n), '{}'::jsonb) into fn_errors
  from (
    select source, count(*) n from public.ops_events
    where level = 'error' and created_at > now() - interval '15 minutes'
    group by source
  ) e;

  -- A job counts as failing while its most recent run failed.
  select coalesce(jsonb_agg(jobname), '[]'::jsonb) into failed_cron
  from (
    select distinct on (j.jobid) j.jobname, d.status
    from cron.job j
    join cron.job_run_details d on d.jobid = j.jobid
    where j.active
    order by j.jobid, d.start_time desc
  ) last_run
  where status = 'failed';

  -- Database triggers call Edge Functions through pg_net; failed calls land here.
  select count(*) into http_failures
  from net._http_response
  where created > now() - interval '15 minutes'
    and (error_msg is not null or status_code >= 400);

  select count(*) filter (where message = 'email.bounced'),
         count(*) filter (where message = 'email.complained')
    into bounces, complaints
  from public.ops_events
  where source = 'resend' and created_at > now() - interval '24 hours';

  -- Active jobs the matcher can't see (no embedding an hour after the last edit).
  select count(*) into stuck_embeddings
  from public.jobs
  where status = 'active' and embedding is null
    and coalesce(updated_at, created_at) < now() - interval '1 hour';

  return jsonb_build_object(
    'db', true,
    'function_errors_15m', fn_errors,
    'failed_cron_jobs', failed_cron,
    'trigger_call_failures_15m', http_failures,
    'email_bounces_24h', bounces,
    'email_complaints_24h', complaints,
    'jobs_missing_embedding', stuck_embeddings,
    'checked_at', now()
  );
end;
$$;

revoke all on function public.ops_health() from public, anon, authenticated;
grant execute on function public.ops_health() to service_role;

-- 30-day retention, alongside the other nightly housekeeping.
select cron.schedule(
  'cleanup-ops-events',
  '27 3 * * *',
  $$delete from public.ops_events where created_at < now() - interval '30 days'$$
);
