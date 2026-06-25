-- Emails the seeker a confirmation when they submit an in-app application.
-- Mirrors invoke_send_push: only fires when app.send_email_url/key are set, so
-- it's a no-op until email is configured. External applies are skipped.
create or replace function public.email_application_submitted()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fn_url text := current_setting('app.send_email_url', true);
  fn_key text := current_setting('app.send_email_key', true);
  seeker_email text;
  jt text;
  cn text;
begin
  if new.is_external then
    return new;
  end if;
  if fn_url is null or fn_url = '' or fn_key is null or fn_key = '' then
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
        '<p>Your application' || coalesce(' for <strong>' || jt || '</strong>', '') ||
        coalesce(' at ' || cn, '') ||
        ' has been submitted.</p><p>You can track its status in the TalentSouq app.</p>'
    )
  );
  return new;
end; $$;

create trigger applications_email_submitted
  after insert on public.applications
  for each row execute function public.email_application_submitted();
