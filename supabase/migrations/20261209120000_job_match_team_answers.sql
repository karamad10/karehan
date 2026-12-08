-- v3 job match emails: the team's answers (8 Dec 2026).
-- · Sign-up: a "Send me daily job matches by email" switch (on by default).
--   Email sign-up passes `job_match_email: false` in the user metadata when
--   it is switched off; the new profile then starts with the emails off.
--   (Apple and Google sign-up call set_my_email_prefs() once signed in.)
-- · The countries candidates can pick as preferred locations become an
--   admin setting, `job_match_countries` (ISO codes; "Anywhere" is always offered).

create or replace function private.email_prefs_from_signup()
returns trigger
language plpgsql
security definer
set search_path = public as $$
begin
  if new.role = 'job_seeker' and exists (
    select 1 from auth.users u
    where u.id = new.id and u.raw_user_meta_data->>'job_match_email' = 'false'
  ) then
    insert into public.email_preferences (user_id, job_match_email, unsubscribed_at, updated_at)
    values (new.id, false, now(), now())
    on conflict (user_id) do update
      set job_match_email = false, unsubscribed_at = now(), updated_at = now();
  end if;
  return new;
end; $$;

revoke all on function private.email_prefs_from_signup() from public, anon, authenticated;

drop trigger if exists email_prefs_from_signup on public.profiles;
create trigger email_prefs_from_signup
  after insert on public.profiles
  for each row execute function private.email_prefs_from_signup();

insert into public.app_settings (key, value) values
  ('job_match_countries', '["AE","SA","QA","KW","BH","OM","SY"]'::jsonb)
on conflict (key) do nothing;
