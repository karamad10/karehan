-- Align the AI invoke functions with invoke_send_push: authenticate the DB→
-- Edge Function call with `Authorization: Bearer <app.*_key>` (the service-role
-- key), which the Functions gateway verifies. The earlier versions sent a custom
-- x-*-secret header, which the gateway rejects before the function runs.
--
-- Set app.ai_match_key / app.ai_embed_key to the project's service-role key
-- (exactly like app.send_push_key). No separate function secret is required.

create or replace function public.invoke_ai_weekly_match()
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := current_setting('app.ai_match_url', true);
  fn_key text := current_setting('app.ai_match_key', true);
begin
  if fn_url is null or fn_url = '' then
    raise notice 'app.ai_match_url not set; skipping ai-weekly-match invoke';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(fn_key, '')
    ),
    body := '{}'::jsonb
  );
end; $$;

create or replace function public.invoke_ai_embed_job()
returns trigger
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := current_setting('app.ai_embed_url', true);
  fn_key text := current_setting('app.ai_embed_key', true);
begin
  if fn_url is null or fn_url = '' then
    return new;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(fn_key, '')
    ),
    body := jsonb_build_object('jobId', new.id)
  );
  return new;
end; $$;
