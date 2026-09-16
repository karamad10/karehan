-- Metered candidate search.
--
-- The directory used to build its filters in the client and query
-- job_seeker_profiles directly. That works, but it leaves nowhere to charge the
-- CV-search quota the bundle spec sells (2,000/month on Basic, unlimited on
-- Premium): a client that simply does not call a "charge me" RPC would search
-- for free, so the limit would be advisory. Moving the query behind this
-- function makes the charge unavoidable — the results and the charge are the
-- same call.
--
-- ── Two deliberate choices about WHEN it charges ───────────────────────────
--  1. Once per search, not once per page. Charging on every page would mean
--     scrolling three screens of results costs three credits, so paging
--     (p_offset > 0) is free and only the first page is billed.
--  2. The count preview is free. `search_candidates_count` powers the live
--     "Show N candidates" button on the filters screen, where the user is still
--     assembling a query and has not searched yet. Charging there would bill
--     people for changing their mind about a dropdown.
--
-- security invoker, so row-level security on job_seeker_profiles still decides
-- what is visible; this function meters access, it does not widen it.

create or replace function public.search_candidates(
  p_filters jsonb default '{}'::jsonb,
  p_limit int default 20,
  p_offset int default 0
)
returns setof jsonb
language plpgsql
security invoker
set search_path = public
as $$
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
$$;
revoke execute on function public.search_candidates(jsonb, int, int) from public, anon;
grant execute on function public.search_candidates(jsonb, int, int) to authenticated;


-- Free: this is the filters screen's live preview, not a search.
create or replace function public.search_candidates_count(p_filters jsonb default '{}'::jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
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
$$;
revoke execute on function public.search_candidates_count(jsonb) from public, anon;
grant execute on function public.search_candidates_count(jsonb) to authenticated;


-- ── Outreach, metered on first contact ─────────────────────────────────────
-- The spec sells "candidate outreach emails" (7,500/yr Basic, 15,000/yr
-- Premium). The product has no email surface — outreach is in-app messaging —
-- so the quota is charged against the equivalent action: an employer opening a
-- NEW conversation with a candidate. One charge per candidate, not per message,
-- because the unit being sold is reaching someone, not talking to them.
--
-- Threads opened by the seeker are never charged: the employer did not initiate
-- and should not pay for being contacted.
-- Keyed on the PARTICIPANTS, not on new.employer_id. `employer_id` is only
-- populated on job-context threads: message_threads_context_check allows
-- (job_id + seeker_id + employer_id), (post_id alone), or all-null for a plain
-- DM. Matching on employer_id would therefore have charged nothing at all for a
-- direct message to a candidate — the most obvious outreach there is.
create or replace function public.charge_outreach_credit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_counterpart uuid;
  v_creator_role public.user_role;
  v_counterpart_role public.user_role;
begin
  if v_uid is null then
    return new; -- service role / seed: nobody to charge
  end if;

  v_counterpart := case
    when new.participant_a_id = v_uid then new.participant_b_id
    when new.participant_b_id = v_uid then new.participant_a_id
    else null
  end;
  if v_counterpart is null then
    return new; -- created on someone else's behalf; not an outreach
  end if;

  select role into v_creator_role from public.profiles where id = v_uid;
  select role into v_counterpart_role from public.profiles where id = v_counterpart;

  -- Employer reaching a job seeker. Seeker-initiated threads are never charged:
  -- the employer did not reach out and should not pay for being contacted.
  if v_creator_role = 'employer' and v_counterpart_role = 'job_seeker' then
    perform private.try_consume_credit('outreach_email', 1);
  end if;

  return new;
end;
$$;
revoke execute on function public.charge_outreach_credit() from public, anon, authenticated;

drop trigger if exists message_threads_charge_outreach on public.message_threads;
create trigger message_threads_charge_outreach
  after insert on public.message_threads
  for each row execute function public.charge_outreach_credit();
