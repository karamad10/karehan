-- Custom GUCs (`alter database ... set "app.*"`) can no longer be set on hosted
-- Supabase: the `postgres` role isn't superuser, so it fails with
-- `42501: permission denied to set parameter`. Store the values in Vault
-- instead and read them through public.app_setting(), which falls back to the
-- legacy GUCs so the already-configured app.send_push_* keep working.
--
-- Configure (run once, as the SQL editor's postgres role):
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/ai-weekly-match', 'app.ai_match_url');
--   select vault.create_secret('<service-role key>', 'app.ai_match_key');
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/ai-embed-job', 'app.ai_embed_url');
--   select vault.create_secret('<service-role key>', 'app.ai_embed_key');
-- To change one later: select vault.update_secret(id, '<new value>') using the
-- id from `select id, name from vault.secrets`.

create extension if not exists supabase_vault with schema vault;

create or replace function public.app_setting(setting_name text)
returns text
language plpgsql
security definer
set search_path = public, vault as $$
declare
  v text;
begin
  begin
    select decrypted_secret into v
    from vault.decrypted_secrets
    where name = setting_name
    limit 1;
  exception when others then
    v := null;
  end;

  if v is null or v = '' then
    v := current_setting(setting_name, true);
  end if;

  return nullif(v, '');
end; $$;

revoke all on function public.app_setting(text) from public, anon, authenticated;

create or replace function public.invoke_ai_weekly_match()
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := public.app_setting('app.ai_match_url');
  fn_key text := public.app_setting('app.ai_match_key');
begin
  if fn_url is null then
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
  fn_url text := public.app_setting('app.ai_embed_url');
  fn_key text := public.app_setting('app.ai_embed_key');
begin
  if fn_url is null then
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
