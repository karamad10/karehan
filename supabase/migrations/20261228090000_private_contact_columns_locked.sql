-- Seeker contact details, step 2 of 2 (step 1: 20261222090000).
--
-- Employers can read job seekers' rows for names, headlines and skills. Until
-- now that included the email, phone, date of birth and CV path of everyone.
-- From here those columns can't be read directly by anyone who is signed in;
-- my_private_details() and applicant_contacts() are the only ways to them.
-- Apply only when phones have the 21 Dec 2026 app update (7f52c280) or later.

revoke select on public.profiles from anon, authenticated;
revoke select on public.job_seeker_profiles from anon, authenticated;

-- Everything except the private columns. A column added later is private until
-- a migration grants it.
do $$
declare
  t record;
begin
  for t in
    select c.table_name,
           string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) as cols
      from information_schema.columns c
     where c.table_schema = 'public'
       and (   (c.table_name = 'profiles' and c.column_name <> 'email')
            or (c.table_name = 'job_seeker_profiles'
                and c.column_name not in ('phone', 'date_of_birth', 'cv_url', 'cv_file_name')))
     group by c.table_name
  loop
    execute format('grant select (%s) on public.%I to authenticated', t.cols, t.table_name);
  end loop;
end $$;

-- Candidate search filters by age. It runs as the employer, so it asks this
-- helper (employers only) instead of reading the birth date, and it no longer
-- returns the date itself.
create or replace function public.seeker_age_between(p_seeker uuid, p_min int, p_max int)
returns boolean
language sql
stable security definer
set search_path = '' as $$
  select (p_min is null or s.date_of_birth <= (current_date - make_interval(years => p_min)))
     and (p_max is null or s.date_of_birth >= (current_date - make_interval(years => p_max)))
    from public.job_seeker_profiles s
   where s.profile_id = p_seeker and public.is_employer();
$$;
revoke execute on function public.seeker_age_between(uuid, int, int) from public, anon;
grant execute on function public.seeker_age_between(uuid, int, int) to authenticated;

CREATE OR REPLACE FUNCTION public.search_candidates(p_filters jsonb DEFAULT '{}'::jsonb, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_kw text := nullif(btrim(coalesce(f->>'keyword', '')), '');
  v_sort text := coalesce(f->>'sort', 'most_relevant');
begin
  if p_limit is null or p_limit <= 0 or p_limit > 100 then
    raise exception 'limit must be between 1 and 100';
  end if;

  if coalesce(p_offset, 0) = 0 then
    perform public.consume_credit('cv_search', 1);
  end if;

  return query
  select jsonb_build_object(
    'id', sp.profile_id,
    'name', coalesce(pr.full_name, 'Candidate'),
    'headline', sp.headline,
    'location', sp.location,
    'avatarUrl', pr.avatar_url,
    'lastActiveAt', pr.last_active_at,
    'gender', sp.gender,
    'nationality', sp.nationality,
    'dateOfBirth', null, -- kept for older app versions; never shown
    'visaStatus', sp.visa_status,
    'noticePeriod', sp.notice_period,
    'educationLevel', sp.education_level,
    'fieldOfStudy', sp.field_of_study,
    'totalExperienceYears', sp.total_experience_years,
    'desiredSalary', sp.desired_salary,
    'desiredSalaryCurrency', sp.desired_salary_currency,
    'willingToRelocate', coalesce(sp.willing_to_relocate, false),
    'hasDrivingLicense', coalesce(sp.has_driving_license, false),
    'drivingLicenseType', sp.driving_license_type,
    'completenessPct', coalesce(sp.completeness_pct, 0),
    -- The file, not the column. See cv_on_file() above.
    'hasCv', public.cv_on_file(sp.profile_id),
    'skills', coalesce((
      select jsonb_agg(sk.name order by sk.name)
      from public.job_seeker_skills jss
      join public.skills sk on sk.id = jss.skill_id
      where jss.profile_id = sp.profile_id
    ), '[]'::jsonb),
    'languages', coalesce((
      select jsonb_agg(jsonb_build_object('name', lg.name, 'level', jsl.level) order by lg.name)
      from public.job_seeker_languages jsl
      join public.languages lg on lg.id = jsl.language_id
      where jsl.profile_id = sp.profile_id
    ), '[]'::jsonb),
    'certifications', coalesce((
      select jsonb_agg(ct.name order by ct.name)
      from public.job_seeker_certifications jsc
      join public.certifications ct on ct.id = jsc.certification_id
      where jsc.profile_id = sp.profile_id
    ), '[]'::jsonb)
  )
  from public.job_seeker_profiles sp
  join public.profiles pr on pr.id = sp.profile_id
  where
        (v_kw is null
          or sp.headline ilike '%' || v_kw || '%'
          or sp.location ilike '%' || v_kw || '%'
          or sp.field_of_study ilike '%' || v_kw || '%')
    and (f->>'location' is null or sp.location ilike '%' || (f->>'location') || '%')
    and (f->>'willingToRelocate' is null or sp.willing_to_relocate is true)
    and (f->>'nationality' is null or sp.nationality ilike '%' || (f->>'nationality') || '%')
    and (f->>'gender' is null or sp.gender::text = f->>'gender')
    -- age >= min  =>  born on or before (today - min years); mirrors dobForAge().
    and ((f->>'ageMin' is null and f->>'ageMax' is null)
          or public.seeker_age_between(sp.profile_id, (f->>'ageMin')::int, (f->>'ageMax')::int))
    and (f->>'experienceMin' is null or sp.total_experience_years >= (f->>'experienceMin')::numeric)
    and (f->>'experienceMax' is null or sp.total_experience_years <= (f->>'experienceMax')::numeric)
    and (f->>'category' is null
          or sp.headline ilike '%' || (f->>'category') || '%'
          or sp.field_of_study ilike '%' || (f->>'category') || '%')
    and (f->>'educationLevel' is null or sp.education_level::text = f->>'educationLevel')
    and (f->>'fieldOfStudy' is null or sp.field_of_study ilike '%' || (f->>'fieldOfStudy') || '%')
    and (f->>'salaryMin' is null or sp.desired_salary >= (f->>'salaryMin')::numeric)
    and (f->>'salaryMax' is null or sp.desired_salary <= (f->>'salaryMax')::numeric)
    and (f->>'currency' is null or sp.desired_salary_currency = f->>'currency')
    and (f->>'visaStatus' is null or sp.visa_status::text = f->>'visaStatus')
    and (f->>'noticePeriod' is null or sp.notice_period::text = f->>'noticePeriod')
    and (f->>'hasDrivingLicense' is null or sp.has_driving_license is true)
    and (f->>'drivingLicenseType' is null
          or sp.driving_license_type ilike '%' || (f->>'drivingLicenseType') || '%')
    and (f->>'lastActiveWithinDays' is null
          or pr.last_active_at >= now() - make_interval(days => (f->>'lastActiveWithinDays')::int))
    -- Language and certification were resolved to an id set in two extra
    -- round trips client-side; as EXISTS they are one query and one plan.
    and (f->>'language' is null or exists (
          select 1 from public.job_seeker_languages jsl
          join public.languages lg on lg.id = jsl.language_id
          where jsl.profile_id = sp.profile_id
            and lg.name ilike '%' || (f->>'language') || '%'
            and (f->>'languageLevel' is null or jsl.level::text = f->>'languageLevel')))
    and (f->>'certification' is null or exists (
          select 1 from public.job_seeker_certifications jsc
          join public.certifications ct on ct.id = jsc.certification_id
          where jsc.profile_id = sp.profile_id
            and ct.name ilike '%' || (f->>'certification') || '%'))
  order by
    case when v_sort = 'salary_asc'   then sp.desired_salary end asc nulls last,
    case when v_sort = 'salary_desc'  then sp.desired_salary end desc nulls last,
    case when v_sort = 'completeness' then sp.completeness_pct end desc nulls last,
    -- Default and "most_relevant" both fall through to recency; relevance
    -- itself is scored client-side against the selected job, as before.
    case when v_sort in ('salary_asc', 'salary_desc', 'completeness')
         then null else pr.last_active_at end desc nulls last,
    sp.profile_id
  limit p_limit offset coalesce(p_offset, 0);
end;
$function$;

CREATE OR REPLACE FUNCTION public.search_candidates_count(p_filters jsonb DEFAULT '{}'::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  f jsonb := coalesce(p_filters, '{}'::jsonb);
  v_kw text := nullif(btrim(coalesce(f->>'keyword', '')), '');
  v_count integer;
begin
  select count(*) into v_count
  from public.job_seeker_profiles sp
  join public.profiles pr on pr.id = sp.profile_id
  where
        (v_kw is null
          or sp.headline ilike '%' || v_kw || '%'
          or sp.location ilike '%' || v_kw || '%'
          or sp.field_of_study ilike '%' || v_kw || '%')
    and (f->>'location' is null or sp.location ilike '%' || (f->>'location') || '%')
    and (f->>'willingToRelocate' is null or sp.willing_to_relocate is true)
    and (f->>'nationality' is null or sp.nationality ilike '%' || (f->>'nationality') || '%')
    and (f->>'gender' is null or sp.gender::text = f->>'gender')
    and ((f->>'ageMin' is null and f->>'ageMax' is null)
          or public.seeker_age_between(sp.profile_id, (f->>'ageMin')::int, (f->>'ageMax')::int))
    and (f->>'experienceMin' is null or sp.total_experience_years >= (f->>'experienceMin')::numeric)
    and (f->>'experienceMax' is null or sp.total_experience_years <= (f->>'experienceMax')::numeric)
    and (f->>'category' is null
          or sp.headline ilike '%' || (f->>'category') || '%'
          or sp.field_of_study ilike '%' || (f->>'category') || '%')
    and (f->>'educationLevel' is null or sp.education_level::text = f->>'educationLevel')
    and (f->>'fieldOfStudy' is null or sp.field_of_study ilike '%' || (f->>'fieldOfStudy') || '%')
    and (f->>'salaryMin' is null or sp.desired_salary >= (f->>'salaryMin')::numeric)
    and (f->>'salaryMax' is null or sp.desired_salary <= (f->>'salaryMax')::numeric)
    and (f->>'currency' is null or sp.desired_salary_currency = f->>'currency')
    and (f->>'visaStatus' is null or sp.visa_status::text = f->>'visaStatus')
    and (f->>'noticePeriod' is null or sp.notice_period::text = f->>'noticePeriod')
    and (f->>'hasDrivingLicense' is null or sp.has_driving_license is true)
    and (f->>'drivingLicenseType' is null
          or sp.driving_license_type ilike '%' || (f->>'drivingLicenseType') || '%')
    and (f->>'lastActiveWithinDays' is null
          or pr.last_active_at >= now() - make_interval(days => (f->>'lastActiveWithinDays')::int))
    and (f->>'language' is null or exists (
          select 1 from public.job_seeker_languages jsl
          join public.languages lg on lg.id = jsl.language_id
          where jsl.profile_id = sp.profile_id
            and lg.name ilike '%' || (f->>'language') || '%'
            and (f->>'languageLevel' is null or jsl.level::text = f->>'languageLevel')))
    and (f->>'certification' is null or exists (
          select 1 from public.job_seeker_certifications jsc
          join public.certifications ct on ct.id = jsc.certification_id
          where jsc.profile_id = sp.profile_id
            and ct.name ilike '%' || (f->>'certification') || '%'));

  return coalesce(v_count, 0);
end;
$function$;


-- Posting copies the author's name and photo onto the post. It read the whole
-- profile row as the author, which the lock above would refuse.
create or replace function public.set_post_author_snapshot()
returns trigger
language plpgsql
set search_path = '' as $$
declare
  p record;
begin
  select id, role, full_name, avatar_url into p from public.profiles where id = new.author_id;
  if p.id is null then
    raise exception 'post author profile not found';
  end if;
  new.author_role = p.role;
  new.author_name = p.full_name;
  new.author_avatar_url = p.avatar_url;
  return new;
end; $$;
