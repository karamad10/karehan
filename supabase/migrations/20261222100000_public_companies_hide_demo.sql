-- The public Companies list showed demo accounts (for example the store
-- reviewers' demo employer), while public_career_page and the job board already
-- hide them, so the website linked to career pages that answer 404.
-- Same function as 20261019120000, plus `p.is_demo = false`. Grants are unchanged
-- (create or replace keeps them).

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
      and p.is_demo = false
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
    'verified', l.license_verified,
    'open_roles', l.open_roles
  ) order by l.is_featured_employer desc, l.open_roles desc, l.company_name), '[]'::jsonb)
  from listed l;
$$;
