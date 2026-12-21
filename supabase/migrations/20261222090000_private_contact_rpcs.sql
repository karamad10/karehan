-- Seeker contact details, step 1 of 2: safe ways to read them.
--
-- ── The problem ─────────────────────────────────────────────────────────────
-- Employers can read job seeker rows (profiles, job_seeker_profiles) so that
-- names, headlines and skills show up across the app. Postgres row-level
-- security works on whole rows, so the same policy also hands every employer,
-- free plan included, each seeker's email, phone, date of birth and CV path.
-- The app never shows them, but anyone with a token can query them.
--
-- ── The fix ────────────────────────────────────────────────────────────────
-- Step 1 (this migration, shipped with an app update): two functions that are
-- the only places those columns are read from now on:
--   * my_private_details()        the signed-in user's own values
--   * applicant_contacts(uuid[])  email, phone and CV path of people who
--                                 applied to a job the caller's company owns
-- Step 2 (a later migration, once phones have the update): revoke SELECT on the
-- columns from anon and authenticated, so a direct read fails.
-- supabase/tests/rls-matrix.ts lists the exposure until step 2 lands.

create or replace function public.my_private_details()
returns table (email text, phone text, date_of_birth date, cv_url text, cv_file_name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.email, s.phone, s.date_of_birth, s.cv_url, s.cv_file_name
    from public.profiles p
    left join public.job_seeker_profiles s on s.profile_id = p.id
   where p.id = (select auth.uid());
$$;

revoke all on function public.my_private_details() from public, anon;
grant execute on function public.my_private_details() to authenticated;

-- Applicants only: applying to a job is when a seeker shares their contact
-- details with that company. Anyone else (search results, the feed, folders)
-- stays behind unlock_candidate and cv-access, which do their own checks.
create or replace function public.applicant_contacts(p_seekers uuid[])
returns table (seeker_id uuid, email text, phone text, cv_url text)
language sql
stable
security definer
set search_path = public
as $$
  select s.profile_id, p.email, s.phone, s.cv_url
    from public.job_seeker_profiles s
    join public.profiles p on p.id = s.profile_id
   where s.profile_id = any (p_seekers)
     and exists (
       select 1
         from public.applications a
         join public.jobs j on j.id = a.job_id
        where a.seeker_id = s.profile_id
          and (j.employer_id = (select auth.uid()) or private.can_access_job(a.job_id))
     );
$$;

revoke all on function public.applicant_contacts(uuid[]) from public, anon;
grant execute on function public.applicant_contacts(uuid[]) to authenticated;

-- Teammates: members of a company see each other's email on the team screen.
create or replace function public.org_member_emails(p_org uuid)
returns table (user_id uuid, email text)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, p.email
    from public.organization_members m
    join public.profiles p on p.id = m.user_id
   where m.organization_id = p_org
     and private.is_org_member(p_org);
$$;

revoke all on function public.org_member_emails(uuid) from public, anon;
grant execute on function public.org_member_emails(uuid) to authenticated;
