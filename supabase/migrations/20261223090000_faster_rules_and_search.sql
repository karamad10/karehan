-- B9 · Load test fixes (pre-launch register K012, K175).
--
-- With 10,000 jobs and 20,000 job seekers the app failed at a tenth of launch
-- load: opening the job feed took 0.8 s of database time and counting candidates
-- 6 to 8 s (the limit is 8). The security rules called a function for every row.
--
-- This changes how the rules are worked out, not what they allow:
--   * "is this row in my set" (my companies, my applicants, hidden demo accounts)
--     is looked up once per request: `x in (select …)` instead of `f(x)` per row.
--   * cheap checks come before expensive ones.
--   * search finds matching jobs through an index instead of reading every job.

create extension if not exists pg_trgm with schema extensions;

-- ── Sets that belong to the signed-in user ───────────────────────────────────
create or replace function private.my_org_ids()
returns setof uuid language sql stable security definer rows 5 set search_path = ''
as $$ select m.organization_id from public.organization_members m where m.user_id = (select auth.uid()) $$;

-- Every job private.can_access_job() says yes to.
create or replace function private.my_accessible_job_ids()
returns setof uuid language sql stable security definer rows 50 set search_path = ''
as $$
  select j.id
  from public.organization_members m
  join public.jobs j on j.employer_id = m.organization_id
  where m.user_id = (select auth.uid())
    and (m.role <> 'hiring_manager'
         or exists (select 1 from public.job_assignments a where a.job_id = j.id and a.user_id = (select auth.uid())))
$$;

create or replace function private.my_applied_job_ids()
returns setof uuid language sql stable security definer rows 50 set search_path = ''
as $$ select a.job_id from public.applications a where a.seeker_id = (select auth.uid()) $$;

-- Demo accounts the viewer must not see: all of them, or none for a demo viewer.
-- `x not in (select private.hidden_demo_ids())` is private.demo_visible(x, me).
create or replace function private.hidden_demo_ids()
returns setof uuid language sql stable security definer rows 10 set search_path = ''
as $$ select p.id from public.profiles p where p.is_demo and not private.is_demo((select auth.uid())) $$;
create index if not exists profiles_demo_idx on public.profiles (id) where is_demo;

-- People blocked by, or blocking, the viewer.
create or replace function private.my_blocked_ids()
returns setof uuid language sql stable security definer rows 10 set search_path = ''
as $$
  select b.blocked_id from public.user_blocks b where b.blocker_id = (select auth.uid())
  union all
  select b.blocker_id from public.user_blocks b where b.blocked_id = (select auth.uid())
$$;

-- Jobs the viewer owns, and the people who applied to them. Functions rather than
-- subqueries in the rules: a subquery brings in the rules of every table it reads,
-- and planning all of those took longer than running the query.
create or replace function private.my_own_job_ids()
returns setof uuid language sql stable security definer rows 50 set search_path = ''
as $$ select j.id from public.jobs j where j.employer_id = (select auth.uid()) $$;

create or replace function private.my_applicant_ids()
returns setof uuid language sql stable security definer rows 100 set search_path = ''
as $$
  select distinct a.seeker_id from public.applications a join public.jobs j on j.id = a.job_id
  where j.employer_id = (select auth.uid())
$$;

create or replace function private.my_applicant_skill_ids()
returns setof uuid language sql stable security definer rows 100 set search_path = ''
as $$
  select distinct s.skill_id from public.job_seeker_skills s
  where s.profile_id in (select private.my_applicant_ids())
$$;

-- Both sides of the viewer's conversations, except blocked ones.
create or replace function private.my_contact_ids()
returns setof uuid language sql stable security definer rows 20 set search_path = ''
as $$
  select unnest(array[t.participant_a_id, t.participant_b_id]) from public.message_threads t
  where (t.participant_a_id = (select auth.uid()) or t.participant_b_id = (select auth.uid()))
    and not private.is_blocked_between(t.participant_a_id, t.participant_b_id)
$$;

revoke execute on function private.my_org_ids(), private.my_accessible_job_ids(), private.my_applied_job_ids(),
  private.hidden_demo_ids(), private.my_blocked_ids(), private.my_own_job_ids(), private.my_applicant_ids(),
  private.my_applicant_skill_ids(), private.my_contact_ids() from public, anon;
grant execute on function private.my_org_ids(), private.my_accessible_job_ids(), private.my_applied_job_ids(),
  private.hidden_demo_ids(), private.my_blocked_ids(), private.my_own_job_ids(), private.my_applicant_ids(),
  private.my_applicant_skill_ids(), private.my_contact_ids() to authenticated, service_role;

-- ── Rules ────────────────────────────────────────────────────────────────────
alter policy "consolidated select access" on public.jobs using (
  employer_id = (select auth.uid())
  or (status = 'active' and hidden_by_admin = false
      and (employer_id not in (select private.hidden_demo_ids()) or id in (select private.my_applied_job_ids()))));
alter policy "org reads jobs" on public.jobs using (employer_id in (select private.my_org_ids()));

alter policy "consolidated select access" on public.applications using (
  seeker_id = (select auth.uid())
  or job_id in (select private.my_own_job_ids()));
alter policy "employer reads applicants" on public.applications using (job_id in (select private.my_accessible_job_ids()));

alter policy "consolidated select access" on public.profiles using (
  id = (select auth.uid())
  or (role = 'job_seeker' and (select public.is_employer()) and id not in (select private.hidden_demo_ids()))
  or (role = 'job_seeker' and id in (select private.my_applicant_ids()))
  or id in (select private.my_contact_ids()));

alter policy "consolidated select access" on public.job_seeker_profiles using (
  profile_id = (select auth.uid())
  or ((select public.is_employer()) and profile_id not in (select private.hidden_demo_ids()))
  or profile_id in (select private.my_applicant_ids()));

alter policy "consolidated select access" on public.job_seeker_skills using (
  profile_id = (select auth.uid()) or (select public.is_employer())
  or profile_id in (select private.my_applicant_ids()));
alter policy "consolidated select access" on public.education using (
  profile_id = (select auth.uid()) or (select public.is_employer())
  or profile_id in (select private.my_applicant_ids()));
alter policy "consolidated select access" on public.work_experience using (
  profile_id = (select auth.uid()) or (select public.is_employer())
  or profile_id in (select private.my_applicant_ids()));
alter policy "consolidated select access" on public.job_seeker_languages using (
  profile_id = (select auth.uid()) or (select public.is_employer()));
alter policy "consolidated select access" on public.job_seeker_certifications using (
  profile_id = (select auth.uid()) or (select public.is_employer()));

-- The shared lists come first: the feed reads them for every job on the page.
alter policy "consolidated select access" on public.skills using (
  is_custom = false
  or created_by = (select auth.uid())
  or exists (select 1 from public.job_seeker_skills jss where jss.skill_id = skills.id and jss.profile_id = (select auth.uid()))
  or ((select public.is_employer()) and exists (select 1 from public.job_seeker_skills jss where jss.skill_id = skills.id))
  or id in (select private.my_applicant_skill_ids()));
alter policy "consolidated select access" on public.certifications using (
  is_custom = false
  or created_by = (select auth.uid())
  or exists (select 1 from public.job_seeker_certifications jsc where jsc.certification_id = certifications.id and jsc.profile_id = (select auth.uid()))
  or ((select public.is_employer()) and exists (select 1 from public.job_seeker_certifications jsc where jsc.certification_id = certifications.id)));

alter policy "read posts" on public.posts using (
  author_id = (select auth.uid())
  or (hidden_by_admin = false and (author_id is null or author_id not in (select private.my_blocked_ids()))));

-- Skills on a job were already readable by everyone; say only that.
alter policy "consolidated select access" on public.job_skills using (true);

-- One company's own rows.
alter policy "org reads ai drafts" on public.ai_assist_outputs using (organization_id in (select private.my_org_ids()));
alter policy "org reads response settings" on public.ai_response_settings using (organization_id in (select private.my_org_ids()));
alter policy "org reads assessment templates" on public.assessment_templates using (organization_id in (select private.my_org_ids()));
alter policy "org reads assessments" on public.assessments using (organization_id in (select private.my_org_ids()));
alter policy "org reads candidate searches" on public.candidate_searches using (organization_id in (select private.my_org_ids()));
alter policy "org reads own unlocks" on public.candidate_unlocks using (employer_id in (select private.my_org_ids()));
alter policy "org reads client companies" on public.client_companies using (organization_id in (select private.my_org_ids()));
alter policy "org reads own media" on public.company_media using (organization_id in (select private.my_org_ids()));
alter policy "org reads own topups" on public.credit_topups using (employer_id in (select private.my_org_ids()));
alter policy "org reads cv folders" on public.cv_folders using (organization_id in (select private.my_org_ids()));
alter policy "org reads own branding grant" on public.employer_branding_grants using (organization_id in (select private.my_org_ids()));
alter policy "employer reads own credits" on public.employer_credits using (employer_id in (select private.my_org_ids()));
alter policy "employer reads own invites" on public.job_invites using (employer_id in (select private.my_org_ids()));
alter policy "members read the roster" on public.organization_members using (organization_id in (select private.my_org_ids()));
alter policy "members read own org" on public.organizations using (id in (select private.my_org_ids()));
alter policy "own subscription read" on public.subscriptions using (employer_id in (select private.my_org_ids()));

-- ── Job feed ─────────────────────────────────────────────────────────────────
-- The feed's own order, so a page is read straight from the index.
create index if not exists jobs_feed_idx on public.jobs (is_featured desc, created_at desc) where status = 'active';

-- What ranking a search needs, readable without opening each (wide) job row.
create unique index if not exists jobs_ranking_idx on public.jobs (id)
  include (employer_id, status, hidden_by_admin, is_featured, created_at);

-- ── Search ───────────────────────────────────────────────────────────────────
-- Everything a word can match, in one indexed column, with a space at each end so
-- "whole word" is just ' hr '. A trigram index answers "contains" in Arabic as
-- well as English.
alter table public.job_search
  add column if not exists s_text text generated always as (' ' || s_all || ' | ' || s_body || ' ') stored;
create index if not exists job_search_text_idx on public.job_search using gin (s_text extensions.gin_trgm_ops);

-- One requirement (its alternatives) as LIKE patterns, with the meaning of
-- private.search_patterns: 3 letters or fewer must be a whole word, longer ones
-- match inside words. LIKE is several times cheaper than a regular expression.
-- An alternative that contains another one adds nothing and is dropped. Terms are
-- normalised (letters, digits, spaces), so there is no % or _ to escape.
create or replace function private.search_likes(req jsonb)
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select array_agg(case when char_length(a) <= 3 then '% ' || a || ' %' else '%' || a || '%' end)
  from jsonb_array_elements_text(req) a
  where not exists (
    select 1 from jsonb_array_elements_text(req) b
    where b <> a and char_length(b) > 3 and strpos(a, b) > 0);
$$;

-- Jobs matching a search, with their score. No visibility check: the callers do that.
-- The first four words are written out so the index can rule jobs out on each of
-- them. Planned with the real words every time, so a missing word drops out. Never
-- reads the whole table: unpacking every description took 0.2 s for a common word.
create or replace function private.job_search_matches(p_query text, p_location text)
returns table (job_id uuid, score int)
language plpgsql
stable
rows 200
set search_path = public, extensions
set plan_cache_mode = force_custom_plan
set enable_seqscan = off
as $$
declare
  reqs jsonb := private.search_requirements(p_query);
  a text[] := private.search_likes(reqs -> 0);
  b text[] := private.search_likes(reqs -> 1);
  c text[] := private.search_likes(reqs -> 2);
  d text[] := private.search_likes(reqs -> 3);
  more text[] := (private.search_patterns(reqs))[5:];
  places jsonb := private.search_requirements(p_location);
  l1 text[] := private.search_likes(places -> 0);
  l2 text[] := private.search_likes(places -> 1);
  l_more text[] := (private.search_patterns(places))[3:];
  qn text := private.search_norm(left(coalesce(p_query, ''), 120));
begin
  if a is not null then
    -- Same score as private.job_search_score(): title 4, company, skills, category
    -- or place 2, description 1, and 3 more when the title has the whole search.
    return query
      select js.job_id,
             case when ' ' || js.s_title || ' ' like any (a) then 4 when ' ' || js.s_all || ' ' like any (a) then 2 else 1 end
             + case when b is null then 0 when ' ' || js.s_title || ' ' like any (b) then 4 when ' ' || js.s_all || ' ' like any (b) then 2 else 1 end
             + case when c is null then 0 when ' ' || js.s_title || ' ' like any (c) then 4 when ' ' || js.s_all || ' ' like any (c) then 2 else 1 end
             + case when d is null then 0 when ' ' || js.s_title || ' ' like any (d) then 4 when ' ' || js.s_all || ' ' like any (d) then 2 else 1 end
             + case when more is null or more = '{}' then 0 else private.job_search_score(js, more, '') end
             + case when strpos(js.s_title, qn) > 0 then 3 else 0 end
      from public.job_search js
      where js.s_text like any (a)
        and (b is null or js.s_text like any (b))
        and (c is null or js.s_text like any (c))
        and (d is null or js.s_text like any (d))
        and (more is null or more = '{}' or js.s_text ~ all (more))
        and (l1 is null or ' ' || js.s_location || ' ' like any (l1))
        and (l2 is null or ' ' || js.s_location || ' ' like any (l2))
        and (l_more is null or l_more = '{}' or js.s_location ~ all (l_more));
  elsif l1 is not null then
    return query
      select js.job_id, 0
      from public.job_search js
      where ' ' || js.s_location || ' ' like any (l1)
        and (l2 is null or ' ' || js.s_location || ' ' like any (l2))
        and (l_more is null or l_more = '{}' or js.s_location ~ all (l_more));
  end if;
end;
$$;
revoke execute on function private.search_likes(jsonb) from public, anon, authenticated;
revoke execute on function private.job_search_matches(text, text) from public, anon, authenticated;

-- Best match first, so search_jobs() doesn't have to read the jobs again to rank them.
create or replace function public.job_search_hits(p_query text default null, p_location text default null)
returns table (job_id uuid, score int)
language sql
stable
security definer
rows 200
set search_path = public
as $$
  select h.job_id, h.score
  from private.job_search_matches(p_query, p_location) h
  join public.jobs j on j.id = h.job_id
  where j.employer_id = (select auth.uid())
     or (j.status = 'active' and j.hidden_by_admin = false and j.employer_id not in (select private.hidden_demo_ids()))
  order by h.score desc, j.is_featured desc, j.created_at desc, j.id;
$$;

-- Take the ranked matches and read each full job in that order. The
-- app asks for 20, so only about 20 descriptions are read instead of every match.
-- `offset 0` keeps it a row-by-row lookup, which is what preserves the ranking.
-- No search_path of its own (all names are qualified): that lets Postgres fold the
-- function into the caller's query and stop at its limit.
create or replace function public.search_jobs(p_query text default null, p_location text default null)
returns setof public.jobs
language sql
stable
as $$
  select j.*
  from (
    select h.job_id
    from public.job_search_hits(p_query, p_location) with ordinality h(job_id, score, pos)
    order by h.pos
  ) ranked
  cross join lateral (select * from public.jobs x where x.id = ranked.job_id offset 0) j;
$$;

-- Folded into the caller's query for the same reason.
alter function private.public_board_rows() reset search_path;

-- The card shows 180 characters: tidy the start of the description, not all of it.
create or replace function private.public_job_card(j jobs, ep employer_profiles)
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
    'summary', left(btrim(regexp_replace(left(coalesce(j.description, ''), 1000), '\s+', ' ', 'g')), 180),
    'company_name', ep.company_name,
    'company_logo_url', ep.logo_url,
    'company_industry', ep.industry,
    'company_career_slug', case when ep.career_page_enabled then ep.career_page_slug end,
    'company_verified', ep.license_verified,
    -- A confidential posting shows as "Client of {company_name}" (v3).
    'is_confidential', j.is_confidential
  );
$function$;

-- Same answer as before; the full job rows are read only for the page returned.
create or replace function public.public_jobs(
  p_q text default null, p_category text default null, p_employment_type text default null, p_location_mode text default null,
  p_employer uuid default null, p_sort text default 'recent', p_location text default null, p_limit integer default 60, p_offset integer default 0)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with term as materialized (
    select private.search_requirements(p_q) is not null or private.search_requirements(p_location) is not null as searching
  ),
  hits as materialized (select * from private.job_search_matches(p_q, p_location)),
  -- Two halves, and only one of them runs: every live job, or just the matches.
  searched as materialized (
    select (r.job).id as id, (r.job).category as category, (r.job).employment_type::text as employment_type,
           (r.job).location_mode::text as location_mode, (r.job).is_featured as is_featured, (r.job).created_at as created_at, 0 as score
    from private.public_board_rows() r
    where not (select searching from term) and (p_employer is null or (r.job).employer_id = p_employer)
    union all
    select (r.job).id, (r.job).category, (r.job).employment_type::text, (r.job).location_mode::text, (r.job).is_featured, (r.job).created_at, h.score
    from hits h
    join private.public_board_rows() r on (r.job).id = h.job_id
    where (select searching from term) and (p_employer is null or (r.job).employer_id = p_employer)
  ),
  filtered as (
    select * from searched s
    where (nullif(p_category, '') is null or s.category = p_category)
      and (nullif(p_employment_type, '') is null or s.employment_type = p_employment_type)
      and (nullif(p_location_mode, '') is null or s.location_mode = p_location_mode)
  ),
  page as (
    select f.id, row_number() over () as pos
    from (
      select id from filtered
      order by score desc, case when p_sort = 'featured' then is_featured end desc nulls last, created_at desc, id
      limit least(greatest(coalesce(p_limit, 60), 1), 100)
      offset greatest(coalesce(p_offset, 0), 0)
    ) f
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce(
      (select jsonb_agg(private.public_job_card(j, ep) order by pg.pos)
       from page pg
       join public.jobs j on j.id = pg.id
       join public.employer_profiles ep on ep.profile_id = j.employer_id),
      '[]'::jsonb),
    'facets', jsonb_build_object(
      'categories', coalesce(
        (select jsonb_agg(jsonb_build_object('name', c.name, 'count', c.n) order by c.n desc, c.name)
         from (select s.category as name, count(*) as n from searched s where s.category is not null group by 1) c),
        '[]'::jsonb),
      'employment_types', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select s.employment_type as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb),
      'location_modes', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select s.location_mode as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb)
    )
  );
$$;
