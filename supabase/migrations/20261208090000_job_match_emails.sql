-- v3: daily job-match emails for candidates (docs/v3-daily-job-emails-spec.md).
--
-- · profiles.language — the app's language, so server-sent email matches it.
-- · job_seeker_profiles.preferred_countries/cities — where the candidate wants to work.
-- · jobs.is_confidential — an agency posting for a client it doesn't name.
-- · email_preferences — on/off, daily/weekly, and the no-login unsubscribe token.
-- · job_match_email_sends/jobs — one row per email and per job in it, so a job
--   is emailed to a candidate once, a day is never sent twice, and opens and
--   clicks can be counted.
-- · applications.source — 'email' when the job was opened from one of these emails.
-- · The daily run at 03:00 UTC (07:00 UAE), off until job_match_email_enabled.

-- ── Columns ──────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists language text not null default 'en';
alter table public.profiles drop constraint if exists profiles_language_check;
alter table public.profiles add constraint profiles_language_check check (language in ('en', 'ar'));

alter table public.job_seeker_profiles
  add column if not exists preferred_countries text[] not null default '{}',
  add column if not exists preferred_cities text[] not null default '{}';
comment on column public.job_seeker_profiles.preferred_countries is
  'ISO 3166-1 alpha-2 codes, or {*} for anywhere. Empty = home country.';

alter table public.jobs
  add column if not exists is_confidential boolean not null default false;
alter table public.jobs drop constraint if exists jobs_confidential_needs_client;
alter table public.jobs add constraint jobs_confidential_needs_client
  check (not is_confidential or client_company_id is not null);

-- A job may only name a client of the organisation posting it.
create or replace function public.jobs_client_belongs_to_employer()
returns trigger
language plpgsql
security definer
set search_path = public as $$
begin
  if new.client_company_id is not null and not exists (
    select 1 from public.client_companies c
     where c.id = new.client_company_id and c.organization_id = new.employer_id
  ) then
    raise exception 'That client belongs to another organisation.' using errcode = '23514';
  end if;
  return new;
end; $$;

drop trigger if exists jobs_client_belongs_to_employer on public.jobs;
create trigger jobs_client_belongs_to_employer
  before insert or update of client_company_id, employer_id on public.jobs
  for each row execute function public.jobs_client_belongs_to_employer();

alter table public.applications
  add column if not exists source text;
alter table public.applications drop constraint if exists applications_source_check;
alter table public.applications add constraint applications_source_check
  check (source is null or source in ('email'));

-- ── Email preferences ───────────────────────────────────────────────────────
create table if not exists public.email_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  job_match_email boolean not null default true,
  job_match_frequency text not null default 'daily'
    check (job_match_frequency in ('daily', 'weekly')),
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  unsubscribed_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.email_preferences enable row level security;

drop policy if exists "email_preferences own select" on public.email_preferences;
create policy "email_preferences own select" on public.email_preferences
  for select to authenticated using (user_id = (select auth.uid()));

-- The token is a credential: clients read their row, and change it only
-- through set_my_email_prefs() below, which never touches the token.
revoke insert, update, delete on public.email_preferences from authenticated;
grant select on public.email_preferences to authenticated;

-- ── Sends ───────────────────────────────────────────────────────────────────
create table if not exists public.job_match_email_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_date date not null,
  frequency text not null check (frequency in ('daily', 'weekly')),
  job_count int not null,
  resend_id text,
  opened_at timestamptz,
  first_click_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, run_date)
);
create index if not exists job_match_email_sends_resend_idx on public.job_match_email_sends (resend_id);
create index if not exists job_match_email_sends_created_idx on public.job_match_email_sends (created_at);

create table if not exists public.job_match_email_jobs (
  user_id uuid not null references public.profiles(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  send_id uuid not null references public.job_match_email_sends(id) on delete cascade,
  clicked_at timestamptz,
  primary key (user_id, job_id)
);
create index if not exists job_match_email_jobs_send_idx on public.job_match_email_jobs (send_id);

-- Service role only (the edge functions); the RPCs below are the public doors.
alter table public.job_match_email_sends enable row level security;
alter table public.job_match_email_jobs enable row level security;
revoke all on public.job_match_email_sends from anon, authenticated;
revoke all on public.job_match_email_jobs from anon, authenticated;

-- ── RPCs ────────────────────────────────────────────────────────────────────
-- The app's settings screen: create or change the signed-in user's row.
create or replace function public.set_my_email_prefs(p_on boolean, p_frequency text)
returns void
language plpgsql
security definer
set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if p_frequency not in ('daily', 'weekly') then
    raise exception 'invalid frequency';
  end if;
  insert into public.email_preferences (user_id, job_match_email, job_match_frequency, unsubscribed_at, updated_at)
  values (auth.uid(), p_on, p_frequency, case when p_on then null else now() end, now())
  on conflict (user_id) do update
    set job_match_email = excluded.job_match_email,
        job_match_frequency = excluded.job_match_frequency,
        unsubscribed_at = case when excluded.job_match_email then null
                               else coalesce(public.email_preferences.unsubscribed_at, now()) end,
        updated_at = now();
end; $$;

revoke all on function public.set_my_email_prefs(boolean, text) from public, anon;
grant execute on function public.set_my_email_prefs(boolean, text) to authenticated;

-- Unsubscribe page and one-click unsubscribe: the token is the only credential.
create or replace function public.email_prefs_by_token(p_token uuid)
returns table (job_match_email boolean, job_match_frequency text, language text)
language sql
stable
security definer
set search_path = public as $$
  select e.job_match_email, e.job_match_frequency, p.language
  from public.email_preferences e
  join public.profiles p on p.id = e.user_id
  where e.unsubscribe_token = p_token;
$$;

create or replace function public.email_prefs_set_by_token(p_token uuid, p_on boolean, p_frequency text default null)
returns boolean
language plpgsql
security definer
set search_path = public as $$
begin
  if p_frequency is not null and p_frequency not in ('daily', 'weekly') then
    raise exception 'invalid frequency';
  end if;
  update public.email_preferences
     set job_match_email = p_on,
         job_match_frequency = coalesce(p_frequency, job_match_frequency),
         unsubscribed_at = case when p_on then null else now() end,
         updated_at = now()
   where unsubscribe_token = p_token;
  return found;
end; $$;

revoke all on function public.email_prefs_by_token(uuid) from public;
revoke all on function public.email_prefs_set_by_token(uuid, boolean, text) from public;
grant execute on function public.email_prefs_by_token(uuid) to anon, authenticated, service_role;
grant execute on function public.email_prefs_set_by_token(uuid, boolean, text) to anon, authenticated, service_role;

-- A click on a job in one of these emails (website job page or app deep link).
-- Only counts a pair that was really sent; anything else is ignored.
create or replace function public.log_job_match_click(p_send_id uuid, p_job_id uuid)
returns void
language plpgsql
security definer
set search_path = public as $$
begin
  update public.job_match_email_jobs
     set clicked_at = coalesce(clicked_at, now())
   where send_id = p_send_id and job_id = p_job_id;
  if found then
    update public.job_match_email_sends
       set first_click_at = coalesce(first_click_at, now())
     where id = p_send_id;
  end if;
end; $$;

revoke all on function public.log_job_match_click(uuid, uuid) from public;
grant execute on function public.log_job_match_click(uuid, uuid) to anon, authenticated, service_role;

-- Weekly numbers for the admin dashboard (server-side, service role).
create or replace function public.job_match_email_stats(p_weeks int default 8)
returns table (week date, sent bigint, opened bigint, clicked bigint, applications bigint)
language plpgsql
stable
security definer
set search_path = public as $$
begin
  return query
  with weeks as (
    select generate_series(date_trunc('week', now()) - make_interval(weeks => greatest(p_weeks, 1) - 1),
                           date_trunc('week', now()), interval '1 week')::date as week
  )
  select w.week,
         (select count(*) from public.job_match_email_sends s where date_trunc('week', s.created_at)::date = w.week),
         (select count(*) from public.job_match_email_sends s where date_trunc('week', s.created_at)::date = w.week and s.opened_at is not null),
         (select count(*) from public.job_match_email_sends s where date_trunc('week', s.created_at)::date = w.week and s.first_click_at is not null),
         (select count(*) from public.applications a where a.source = 'email' and date_trunc('week', a.created_at)::date = w.week)
  from weeks w
  order by w.week desc;
end; $$;

revoke all on function public.job_match_email_stats(int) from public, anon, authenticated;
grant execute on function public.job_match_email_stats(int) to service_role;

-- ── Settings (kill switch off until the test email is approved) ─────────────
insert into public.app_settings (key, value) values
  ('job_match_email_enabled', 'false'::jsonb),
  ('job_match_min_score', '60'::jsonb),
  ('job_match_max_jobs', '10'::jsonb),
  ('ios_store_url', 'null'::jsonb),
  ('android_store_url', 'null'::jsonb)
on conflict (key) do nothing;

-- ── Daily run ───────────────────────────────────────────────────────────────
-- Same door as the weekly AI match: the URL is derived from app.ai_match_url
-- (…/functions/v1/ai-weekly-match) unless app.job_match_email_url is set, and
-- the same service key authenticates it.
create or replace function public.invoke_job_match_email()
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
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  );
end; $$;

revoke execute on function public.invoke_job_match_email() from public, anon, authenticated;
grant execute on function public.invoke_job_match_email() to service_role;

do $$
begin
  begin
    perform cron.unschedule('job-match-email');
  exception when others then
    null;
  end;
  begin
    perform cron.schedule('job-match-email', '0 3 * * *', 'select public.invoke_job_match_email();');
  exception when others then
    raise notice 'could not schedule job-match-email: %', sqlerrm;
  end;
end $$;


-- The public board (website) needs the confidential flag to label the company.
CREATE OR REPLACE FUNCTION private.public_job_card(j jobs, ep employer_profiles)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'id', j.id,
    'title', j.title,
    'title_ar', j.title_ar,
    'category', j.category,
    'employment_type', j.employment_type,
    'location_mode', j.location_mode,
    'location_text', j.location_text,
    'salary_min', j.salary_min,
    'salary_max', j.salary_max,
    'salary_currency', j.salary_currency,
    'salary_period', j.salary_period,
    'is_featured', j.is_featured,
    'external_apply', j.apply_url is not null,
    'created_at', j.created_at,
    'application_deadline', j.application_deadline,
    'summary', left(btrim(regexp_replace(coalesce(j.description, ''), '\s+', ' ', 'g')), 180),
    'company_name', ep.company_name,
    'company_logo_url', ep.logo_url,
    'company_industry', ep.industry,
    'company_career_slug', case when ep.career_page_enabled then ep.career_page_slug end,
    'company_verified', ep.license_verified,
    -- A confidential posting shows as "Client of {company_name}" (v3).
    'is_confidential', j.is_confidential
  );
$function$;
