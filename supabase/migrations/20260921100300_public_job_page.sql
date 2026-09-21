-- One published job, readable by a signed-out visitor.
--
-- The mobile app shares links of the form https://talentsouq.it.com/jobs/<uuid>
-- and the public website renders that page — but every SELECT policy on
-- public.jobs is granted to `authenticated` only, so an anonymous reader gets
-- nothing back and the page rendered "404". That is the one URL a candidate is
-- most likely to be handed by someone they know.
--
-- An RPC rather than an `anon` policy on the table, deliberately:
--
--   · It returns exactly one row, by id, and only when that row is genuinely
--     public (active and not hidden by a moderator). A table policy would open
--     `jobs` to `select=*&limit=10000` through PostgREST — the whole board,
--     scrapable in one request.
--   · It returns a whitelist of columns. The table carries moderation notes,
--     embeddings, test-data flags and the employer's internal id; none of that
--     belongs in a public payload, and a policy cannot express that.
--
-- Mirrors the shape public.public_profile() already uses for the same reason.

create or replace function public.public_job(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', j.id,
    'title', j.title,
    'category', j.category,
    'employment_type', j.employment_type,
    'location_mode', j.location_mode,
    'location_text', j.location_text,
    'salary_min', j.salary_min,
    'salary_max', j.salary_max,
    'salary_currency', j.salary_currency,
    'salary_period', j.salary_period,
    'description', j.description,
    'experience_level', j.experience_level,
    'experience_min', j.experience_min,
    'experience_max', j.experience_max,
    'application_deadline', j.application_deadline,
    -- Whether applying happens inside TalentSouq or on the employer's own site.
    -- The URL itself is public on the employer's listing, so it is safe to
    -- return, and without it the page cannot offer the right button.
    'apply_url', j.apply_url,
    'is_featured', j.is_featured,
    'created_at', j.created_at,
    'company_name', ep.company_name,
    'company_logo_url', ep.logo_url,
    'company_industry', ep.industry,
    'company_size', ep.size,
    'skills', coalesce((
      select jsonb_agg(s.name order by s.name)
      from public.job_skills js
      join public.skills s on s.id = js.skill_id
      where js.job_id = j.id
    ), '[]'::jsonb)
  )
  from public.jobs j
  left join public.employer_profiles ep on ep.profile_id = j.employer_id
  where j.id = p_id
    and j.status = 'active'
    and j.hidden_by_admin = false;
$$;

revoke execute on function public.public_job(uuid) from public;
grant execute on function public.public_job(uuid) to anon, authenticated;
