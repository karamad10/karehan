-- The live board for the public website (report RPT-2026-014 §6).
--
-- talentsouq.it.com showed demo companies, demo jobs and made-up numbers. Its
-- public pages (/, /jobs, /jobs/[id], /companies, /careers/[slug], sitemap)
-- now read real data through these functions.
--
-- Same approach as public_job() and public_profile(): security-definer RPCs
-- that return a whitelist of columns, never an `anon` policy on a table. A
-- table policy opens `select=*` to a signed-out scraper, including moderation
-- notes, embeddings, test-data flags, internal ids and employer contact details.
--
-- Also closes a leak found while building this: a table-wide `anon` grant on
-- employer_profiles, gated only on `career_page_enabled`, let any signed-out
-- visitor read the contact email, phone and trade licence number of every
-- company with a published career page. The career page now goes through
-- public_career_page() instead.

-- ── One definition of "public" ───────────────────────────────────────────────
-- A job is public when it is active, not pulled by a moderator, not seed/test
-- data and not past its deadline, and its employer is an active, real account.
create or replace function private.public_board_rows()
returns table (job public.jobs, company public.employer_profiles)
language sql
stable
set search_path = public
as $$
  select j, ep
  from public.jobs j
  join public.employer_profiles ep on ep.profile_id = j.employer_id
  join public.profiles p on p.id = j.employer_id
  where j.status = 'active'
    and j.hidden_by_admin = false
    and j.is_test_data = false
    and j.application_deadline >= current_date
    and p.status = 'active'
    and p.is_test_data = false;
$$;

-- The JobCard whitelist (spec §4.2). `summary` is the description collapsed to
-- one line and cut at 180 characters; the full text is only on the detail page.
create or replace function private.public_job_card(j public.jobs, ep public.employer_profiles)
returns jsonb
language sql
immutable
set search_path = public
as $$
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
    'company_career_slug', case when ep.career_page_enabled then ep.career_page_slug end
  );
$$;

revoke execute on function private.public_board_rows() from public, anon, authenticated;
revoke execute on function private.public_job_card(public.jobs, public.employer_profiles) from public, anon, authenticated;

-- ── public_jobs ──────────────────────────────────────────────────────────────
-- Search is a literal, case-insensitive match on title, Arabic title, location
-- and company name; `p_location` narrows by the location text alone. `%` and
-- `_` are escaped and both terms are capped at 80 characters. Facets describe the search (and employer), not the facet
-- selections, so a visitor on "Engineering" can still see and switch to
-- "Design". `p_limit` is clamped to 1..100.
create or replace function public.public_jobs(
  p_q text default null,
  p_category text default null,
  p_employment_type text default null,
  p_location_mode text default null,
  p_employer uuid default null,
  p_sort text default 'recent',
  p_location text default null,
  p_limit int default 60,
  p_offset int default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with term as (
    select nullif(btrim(left(coalesce(p_q, ''), 80)), '') as q,
           nullif(btrim(left(coalesce(p_location, ''), 80)), '') as loc
  ),
  pattern as (
    select
      case when q is null then null
        else '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%' end as pat,
      case when loc is null then null
        else '%' || replace(replace(replace(loc, '\', '\\'), '%', '\%'), '_', '\_') || '%' end as loc_pat
    from term
  ),
  searched as (
    select r.job, r.company
    from private.public_board_rows() r, pattern
    where (p_employer is null or (r.job).employer_id = p_employer)
      and (pattern.loc_pat is null or (r.job).location_text ilike pattern.loc_pat escape '\')
      and (
        pattern.pat is null
        or (r.job).title ilike pattern.pat escape '\'
        or (r.job).title_ar ilike pattern.pat escape '\'
        or (r.job).location_text ilike pattern.pat escape '\'
        or (r.company).company_name ilike pattern.pat escape '\'
      )
  ),
  filtered as (
    select * from searched s
    where (nullif(p_category, '') is null or (s.job).category = p_category)
      and (nullif(p_employment_type, '') is null or (s.job).employment_type::text = p_employment_type)
      and (nullif(p_location_mode, '') is null or (s.job).location_mode::text = p_location_mode)
  ),
  page as (
    select f.job, f.company
    from filtered f
    order by
      case when p_sort = 'featured' then (f.job).is_featured end desc nulls last,
      (f.job).created_at desc,
      (f.job).id
    limit least(greatest(coalesce(p_limit, 60), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce(
      (select jsonb_agg(private.public_job_card(pg.job, pg.company)
                        order by case when p_sort = 'featured' then (pg.job).is_featured end desc nulls last,
                                 (pg.job).created_at desc, (pg.job).id)
       from page pg),
      '[]'::jsonb),
    'facets', jsonb_build_object(
      'categories', coalesce(
        (select jsonb_agg(jsonb_build_object('name', c.name, 'count', c.n) order by c.n desc, c.name)
         from (select (s.job).category as name, count(*) as n from searched s
               where (s.job).category is not null group by 1) c),
        '[]'::jsonb),
      'employment_types', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select (s.job).employment_type::text as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb),
      'location_modes', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select (s.job).location_mode::text as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb)
    )
  );
$$;

-- ── public_companies ─────────────────────────────────────────────────────────
-- Employers a visitor can do something with: at least one public job, or a
-- published career page. No contact columns, no ids.
create or replace function public.public_companies()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with open_roles as (
    select (r.job).employer_id as id, count(*) as n
    from private.public_board_rows() r
    group by 1
  ),
  listed as (
    select ep.*, coalesce(o.n, 0) as open_roles
    from public.employer_profiles ep
    join public.profiles p on p.id = ep.profile_id
    left join open_roles o on o.id = ep.profile_id
    where p.status = 'active'
      and p.is_test_data = false
      and nullif(btrim(ep.company_name), '') is not null
      and (coalesce(o.n, 0) > 0 or (ep.career_page_enabled and ep.career_page_slug is not null))
    order by ep.is_featured_employer desc, coalesce(o.n, 0) desc, ep.company_name
    limit 500
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', l.company_name,
    'logo_url', l.logo_url,
    'industry', l.industry,
    'size', l.size,
    'hq_location', l.hq_location,
    'summary', nullif(left(btrim(regexp_replace(coalesce(l.description, ''), '\s+', ' ', 'g')), 200), ''),
    'career_page_slug', case when l.career_page_enabled then l.career_page_slug end,
    'is_featured_employer', l.is_featured_employer,
    'open_roles', l.open_roles
  ) order by l.is_featured_employer desc, l.open_roles desc, l.company_name), '[]'::jsonb)
  from listed l;
$$;

-- ── public_career_page ───────────────────────────────────────────────────────
-- null for an unknown, unpublished or suspended/test employer's slug.
create or replace function public.public_career_page(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'company', jsonb_build_object(
      'name', ep.company_name,
      'logo_url', ep.logo_url,
      'cover_image_url', ep.cover_image_url,
      'industry', ep.industry,
      'hq_location', ep.hq_location,
      'size', ep.size,
      'website', ep.website,
      'description', ep.description,
      'career_page_headline', ep.career_page_headline,
      'career_page_intro', ep.career_page_intro,
      'career_page_slug', ep.career_page_slug
    ),
    'jobs', coalesce((
      select jsonb_agg(private.public_job_card(r.job, r.company)
                       order by (r.job).is_featured desc, (r.job).created_at desc)
      from private.public_board_rows() r
      where (r.job).employer_id = ep.profile_id
    ), '[]'::jsonb),
    'stories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'body', m.body, 'image_url', m.image_url,
        'video_url', m.video_url, 'author_name', m.author_name, 'author_role', m.author_role
      ) order by m.position, m.created_at)
      from public.company_media m
      where m.organization_id = ep.profile_id and m.is_published and m.kind = 'story'
    ), '[]'::jsonb),
    'videos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'body', m.body, 'image_url', m.image_url,
        'video_url', m.video_url, 'author_name', m.author_name, 'author_role', m.author_role
      ) order by m.position, m.created_at)
      from public.company_media m
      where m.organization_id = ep.profile_id and m.is_published and m.kind = 'video'
    ), '[]'::jsonb)
  )
  from public.employer_profiles ep
  join public.profiles p on p.id = ep.profile_id
  where ep.career_page_slug = p_slug
    and ep.career_page_enabled
    and p.status = 'active'
    and p.is_test_data = false;
$$;

-- ── public_job: same rule as the board, plus the Arabic fields ──────────────
create or replace function public.public_job(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select private.public_job_card(r.job, r.company) || jsonb_build_object(
    'description', (r.job).description,
    'description_ar', (r.job).description_ar,
    'experience_level', (r.job).experience_level,
    'experience_min', (r.job).experience_min,
    'experience_max', (r.job).experience_max,
    -- Whether applying happens inside TalentSouq or on the employer's own
    -- site. Public on the employer's listing already.
    'apply_url', (r.job).apply_url,
    'company_size', (r.company).size,
    'skills', coalesce((
      select jsonb_agg(s.name order by s.name)
      from public.job_skills js
      join public.skills s on s.id = js.skill_id
      where js.job_id = (r.job).id
    ), '[]'::jsonb)
  )
  from private.public_board_rows() r
  where (r.job).id = p_id;
$$;

revoke execute on function public.public_jobs(text, text, text, text, uuid, text, text, int, int) from public;
revoke execute on function public.public_companies() from public;
revoke execute on function public.public_career_page(text) from public;
revoke execute on function public.public_job(uuid) from public;
grant execute on function public.public_jobs(text, text, text, text, uuid, text, text, int, int) to anon, authenticated;
grant execute on function public.public_companies() to anon, authenticated;
grant execute on function public.public_career_page(text) to anon, authenticated;
grant execute on function public.public_job(uuid) to anon, authenticated;

-- ── Close the anonymous read on employer_profiles ────────────────────────────
-- Signed-in users keep "read company profiles"; anonymous readers go through
-- public_career_page() / public_companies(), which return no contact columns.
drop policy if exists "published career pages are public" on public.employer_profiles;
revoke select on public.employer_profiles from anon;
