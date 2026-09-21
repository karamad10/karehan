-- Read push + application-email settings from Vault, like everything else.
--
-- `alter database postgres set "app.send_push_url" = ...` fails on hosted
-- Supabase with `42501: permission denied to set parameter` — the postgres role
-- is not superuser there. That is exactly why `public.app_setting()` exists
-- (20260818120000_app_setting_vault.sql), but only the two AI invokers were
-- moved over to it. Two functions were left reading `current_setting` directly:
--
--   invoke_send_push             — no push notification can ever be delivered
--   email_application_submitted  — the "we got your application" email never
--                                  sends, even once the Vault key is correct
--
-- Both now ask `app_setting()`, which reads Vault first and falls back to the
-- legacy GUC, so a local stack that still sets them in config keeps working.
create or replace function public.invoke_send_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url text := public.app_setting('app.send_push_url');
  fn_key text := public.app_setting('app.send_push_key');
begin
  if fn_url is not null and fn_key is not null then
    perform net.http_post(
      url := fn_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || fn_key,
        'x-send-push-secret', fn_key
      ),
      body := jsonb_build_object('notification', to_jsonb(new))
    );
  end if;
  return new;
end; $$;

create or replace function public.email_application_submitted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url text := public.app_setting('app.send_email_url');
  fn_key text := public.app_setting('app.send_email_key');
  seeker_email text;
  jt text;
  cn text;
begin
  -- An external application is a link-out to someone else's site; there is
  -- nothing here to confirm.
  if new.is_external then
    return new;
  end if;
  if fn_url is null or fn_key is null then
    return new;
  end if;

  select p.email into seeker_email from public.profiles p where p.id = new.seeker_id;
  select j.title, ep.company_name into jt, cn
    from public.jobs j
    left join public.employer_profiles ep on ep.profile_id = j.employer_id
    where j.id = new.job_id;

  if seeker_email is null then
    return new;
  end if;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || fn_key,
      'x-send-email-secret', fn_key
    ),
    body := jsonb_build_object(
      'to', seeker_email,
      'subject', 'Application submitted' || coalesce(' — ' || jt, ''),
      'html',
        '<p>Your application' || coalesce(' for <strong>' || public.html_escape(jt) || '</strong>', '') ||
        coalesce(' at ' || public.html_escape(cn), '') ||
        ' has been submitted.</p><p>You can track its status in the TalentSouq app.</p>'
    )
  );
  return new;
end; $$;
