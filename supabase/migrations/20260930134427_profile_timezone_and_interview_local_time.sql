-- Interview notification in the seeker's local time (report RPT-2026-014 §7).
--
-- The notification said "Dec 01, 16:00 UTC". A candidate in Damascus or Dubai
-- had to convert it themselves, and a wrong conversion is a missed interview.
--
-- 1. `profiles.timezone`: the device's IANA zone, written by the app on every
--    session (best-effort; never blocks sign-in). The existing "own profile"
--    update policy already lets a user write their own row, and the privileged
--    column guard only protects role/status.
-- 2. The trigger formats the time in that zone and names it. An unknown or
--    missing zone falls back to Asia/Dubai rather than failing the insert.
-- 3. The exact instant and the zone travel in `data`, so the app re-renders the
--    time in the device's own zone and language instead of parsing the body.

alter table public.profiles add column if not exists timezone text;

alter table public.profiles drop constraint if exists profiles_timezone_length;
alter table public.profiles
  add constraint profiles_timezone_length check (timezone is null or char_length(timezone) <= 64);

comment on column public.profiles.timezone is
  'IANA time zone of the user''s device (e.g. Asia/Damascus), written by the app. Used to format times in notifications.';

create or replace function public.notify_interview_scheduled()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seeker_id uuid;
  v_title text;
  v_tz text;
begin
  select a.seeker_id, j.title, p.timezone
    into v_seeker_id, v_title, v_tz
  from public.applications a
  join public.jobs j on j.id = a.job_id
  join public.profiles p on p.id = a.seeker_id
  where a.id = new.application_id;

  if v_seeker_id is null then
    return new;
  end if;

  if v_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    v_tz := 'Asia/Dubai';
  end if;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_seeker_id,
    'interview_scheduled',
    'Interview scheduled',
    coalesce(v_title, 'Your application') || ' · ' ||
      to_char(new.scheduled_at at time zone v_tz, 'Mon DD, HH24:MI') || ' ' || v_tz,
    jsonb_build_object(
      'interviewId', new.id,
      'applicationId', new.application_id,
      'scheduledAt', new.scheduled_at,
      'timezone', v_tz
    )
  );

  return new;
end;
$$;

revoke execute on function public.notify_interview_scheduled() from public, anon, authenticated;
