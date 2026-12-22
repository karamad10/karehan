-- Production checks on our own schedule. GitHub starts scheduled workflows
-- hours late or not at all, so pg_cron now calls the ops-alert Edge Function
-- every 10 minutes and the GitHub monitor is the second look from outside.
--
-- ops_alert_state: the checks failing right now (one row each).
-- ops_alert_runs:  when ops-alert last finished, so ops-health can say it stopped.

create table public.ops_alert_state (
  name text primary key,
  fails integer not null default 1,
  alerted boolean not null default false,
  since timestamptz not null default now(),
  detail text not null default ''
);

create table public.ops_alert_runs (
  id boolean primary key default true check (id),
  last_run_at timestamptz not null
);

alter table public.ops_alert_state enable row level security;
alter table public.ops_alert_runs enable row level security;
-- No policies: only the service role (Edge Functions) reads or writes.
revoke all on public.ops_alert_state, public.ops_alert_runs from anon, authenticated;
grant select, insert, update, delete on public.ops_alert_state, public.ops_alert_runs to service_role;

create function public.invoke_ops_alert(p_mode text default 'check')
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := replace(public.app_setting('app.ai_match_url'), '/ai-weekly-match', '/ops-alert');
  fn_key text := public.app_setting('app.ai_match_key');
begin
  if fn_url is null then
    raise notice 'no function URL; skipping ops-alert';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(fn_key, '')
    ),
    body := jsonb_build_object('mode', p_mode),
    timeout_milliseconds := 90000
  );
end; $$;

revoke execute on function public.invoke_ops_alert(text) from public, anon, authenticated;
grant execute on function public.invoke_ops_alert(text) to service_role;

select cron.schedule('ops-alert', '*/10 * * * *', $$select public.invoke_ops_alert()$$);
-- 09:00 Dubai: the daily summary email.
select cron.schedule('ops-alert-daily', '2 5 * * *', $$select public.invoke_ops_alert('daily')$$);
