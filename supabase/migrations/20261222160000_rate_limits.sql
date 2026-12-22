-- B6 · Rate limits for every Edge Function that costs money or sends
-- something (pre-launch register K119).
--
-- A fixed-window counter in Postgres: no new service to run. One row per
-- (bucket, key, window). rate_limit_hit() counts the call and says whether it
-- is still within the limit, atomically, so parallel calls can't slip past.
-- Only the service role (the Edge Functions) can use it.

create table private.rate_limit_hits (
  bucket text not null,
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (bucket, key, window_start)
);

create index rate_limit_hits_window on private.rate_limit_hits (window_start);

comment on table private.rate_limit_hits is
  'B6: per-user / per-IP call counters for Edge Functions. Rows older than a day are removed nightly.';

-- Count one call. True while the caller is within p_limit calls per p_window_seconds.
create or replace function public.rate_limit_hit(p_bucket text, p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits int;
begin
  insert into private.rate_limit_hits as r (bucket, key, window_start, hits)
  values (p_bucket, left(p_key, 200), v_window, 1)
  on conflict (bucket, key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

revoke all on function public.rate_limit_hit(text, text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, int, int) to service_role;

select cron.schedule(
  'cleanup-rate-limits',
  '47 3 * * *',
  $$delete from private.rate_limit_hits where window_start < now() - interval '1 day'$$
);
