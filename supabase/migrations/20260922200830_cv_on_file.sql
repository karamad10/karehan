-- Tell the employer whether a CV actually exists, before they spend on it.
--
-- "Couldn't open the CV" was the most common thing the employer saw on the
-- candidate list, and the function returning it was right every time: of the
-- 126 profiles carrying a `cv_url`, only 6 had a file behind it. A profile row
-- outlives its file — a failed upload, a CV removed after the search results
-- were rendered, and every seeded row, which has a path and no object.
--
-- `cv_url` is therefore not a usable answer to "does this candidate have a CV".
-- The only true answer is in `storage.objects`, which an employer cannot read
-- for someone else's file. Hence a security-definer predicate: it answers that
-- one boolean and exposes nothing else about the object.
create or replace function public.cv_on_file(p_seeker uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1
    from public.job_seeker_profiles sp
    join storage.objects o
      on o.bucket_id = 'cvs' and o.name = btrim(sp.cv_url)
    where sp.profile_id = p_seeker
      and coalesce(btrim(sp.cv_url), '') <> ''
  );
$$;

revoke all on function public.cv_on_file(uuid) from public;
grant execute on function public.cv_on_file(uuid) to authenticated;

comment on function public.cv_on_file(uuid) is
  'True when this candidate has a CV file that really exists in the cvs bucket. '
  'Deliberately narrow: it answers one boolean so the employer UI can avoid '
  'offering (and charging for) a CV view that cannot succeed.';

-- Carry it into the candidate directory, so the list can show the state up
-- front rather than discovering it inside a paid call.
create or replace function public.search_candidates(
  p_filters jsonb default '{}'::jsonb,
  p_limit integer default 20,
  p_offset integer default 0
)
returns setof jsonb
language plpgsql
set search_path to 'public'
as $function$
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
    'dateOfBirth', sp.date_of_birth,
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
    and (f->>'ageMin' is null
          or sp.date_of_birth <= (current_date - make_interval(years => (f->>'ageMin')::int)))
    and (f->>'ageMax' is null
          or sp.date_of_birth >= (current_date - make_interval(years => (f->>'ageMax')::int)))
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
