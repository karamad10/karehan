-- v3 job match emails: fixes from review (8 Dec 2026).

-- 1. Deleting a client company sets its jobs' client_company_id to null (FK
--    on delete set null), which broke jobs_confidential_needs_client for a
--    confidential job and made the delete fail. A job with no client can't be
--    confidential, so clear the flag in the same row update. The cross-org
--    guard is unchanged.
create or replace function public.jobs_client_belongs_to_employer()
returns trigger
language plpgsql
security definer
set search_path = public as $$
begin
  if new.client_company_id is null then
    new.is_confidential := false;
  elsif not exists (
    select 1 from public.client_companies c
     where c.id = new.client_company_id and c.organization_id = new.employer_id
  ) then
    raise exception 'That client belongs to another organisation.' using errcode = '23514';
  end if;
  return new;
end; $$;

drop trigger if exists jobs_client_belongs_to_employer on public.jobs;
create trigger jobs_client_belongs_to_employer
  before insert or update of client_company_id, employer_id, is_confidential on public.jobs
  for each row execute function public.jobs_client_belongs_to_employer();

-- 2. A click is only counted for the person the email went to. Signed in
--    (the app): it must be their own send. Signed out (the website, opened
--    from the email on a computer): still counted, as the link came from the
--    email; that figure is approximate by nature (forwards, link scanners).
create or replace function public.log_job_match_click(p_send_id uuid, p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  caller uuid := auth.uid();
begin
  update public.job_match_email_jobs j
     set clicked_at = coalesce(j.clicked_at, now())
   where j.send_id = p_send_id
     and j.job_id = p_job_id
     and (caller is null or j.user_id = caller);
  if found then
    update public.job_match_email_sends
       set first_click_at = coalesce(first_click_at, now())
     where id = p_send_id;
  end if;
end; $$;

-- 3. applications.source = 'email' is set by the app; keep it only when the
--    job really was emailed to this candidate, so the admin figure can't be
--    inflated from a client.
create or replace function public.applications_check_email_source()
returns trigger
language plpgsql
security definer
set search_path = public as $$
begin
  if new.source = 'email' and not exists (
    select 1 from public.job_match_email_jobs j
     where j.user_id = new.seeker_id and j.job_id = new.job_id
  ) then
    new.source := null;
  end if;
  return new;
end; $$;

drop trigger if exists applications_check_email_source on public.applications;
create trigger applications_check_email_source
  before insert or update of source on public.applications
  for each row execute function public.applications_check_email_source();

-- 4. Pages of seekers run one after another, not all at once (Resend allows
--    10 sends a second). The function asks for the next page through this,
--    once its own page is done; pg_net sends it in the background, so no
--    invocation waits on the next.
drop function if exists public.invoke_job_match_email();
create or replace function public.invoke_job_match_email(p_offset integer default 0)
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := coalesce(
    public.app_setting('app.job_match_email_url'),
    replace(public.app_setting('app.ai_match_url'), '/ai-weekly-match', '/job-match-email')
  );
  fn_key text := public.app_setting('app.ai_match_key');
begin
  if fn_url is null then
    raise notice 'no function URL; skipping job-match-email';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(fn_key, '')
    ),
    body := jsonb_build_object('offset', greatest(coalesce(p_offset, 0), 0)),
    timeout_milliseconds := 300000
  );
end; $$;

revoke execute on function public.invoke_job_match_email(integer) from public, anon, authenticated;
grant execute on function public.invoke_job_match_email(integer) to service_role;
