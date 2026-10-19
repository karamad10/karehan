-- Verified employers (launch, Oct 2026): the review's interim process.
--
-- `employer_profiles.license_verified` is the verification flag. It has existed
-- since the role extensions as "admin-controlled", but nothing enforced that:
-- an employer could set it on their own row through "own employer write
-- update". At launch a TRIOVATE admin sets it by hand, from the admin panel
-- (service role), for employers they have vetted. No self-serve flow; the
-- badge shows only where it is true. A real licence check comes post-launch.

-- ── Only the service role (admin panel) or a direct database session may set it ──
create or replace function public.guard_employer_verification()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- auth.role() is the caller's JWT role: 'service_role' for the admin panel,
  -- null for a direct database session. Only app and anonymous callers are held back.
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.license_verified := false;
      new.email_domain_verified := false;
    else
      new.license_verified := old.license_verified;
      new.email_domain_verified := old.email_domain_verified;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists employer_profiles_guard_verification on public.employer_profiles;
create trigger employer_profiles_guard_verification
  before insert or update on public.employer_profiles
  for each row execute function public.guard_employer_verification();

-- ── Expose it on the public board ────────────────────────────────────────────
-- Same whitelist as 20260930141608_public_board, plus `company_verified`.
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
    'company_career_slug', case when ep.career_page_enabled then ep.career_page_slug end,
    'company_verified', ep.license_verified
  );
$$;

revoke execute on function private.public_job_card(public.jobs, public.employer_profiles) from public, anon, authenticated;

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
    'verified', l.license_verified,
    'open_roles', l.open_roles
  ) order by l.is_featured_employer desc, l.open_roles desc, l.company_name), '[]'::jsonb)
  from listed l;
$$;

-- ── No placeholder company names or job titles ───────────────────────────────
-- Production collected companies named "Yes" and "Dddsd". Mirrors
-- packages/shared/src/placeholder-text.ts (the app's form validation). Checked
-- only when the value is set or changed, so existing rows and the triggers that
-- touch them for other reasons (the Premium badge) are unaffected.
create or replace function private.is_placeholder_text(p_text text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    length(btrim(p_text)) < 2
    or btrim(p_text) !~ '[[:alpha:]]'
    or lower(btrim(p_text)) = any (array[
      'yes','no','ok','test','testing','tester','demo','sample','example',
      'company','my company','business','name','none','n/a','na','null','nil',
      'asd','asdf','asdasd','qwe','qwerty','abc','abcd','xxx','xyz','aaa',
      'foo','bar','lorem','lorem ipsum','nothing','-','.'
    ])
    -- Mashing is one word ("Dddsd"); "AAA Corp" is a real name.
    or (btrim(p_text) !~ '\s' and btrim(p_text) ~* '([[:alpha:]])\1\1');
$$;

revoke execute on function private.is_placeholder_text(text) from public, anon, authenticated;

create or replace function public.guard_company_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.company_name is not null
     and (tg_op = 'INSERT' or new.company_name is distinct from old.company_name)
     and private.is_placeholder_text(new.company_name) then
    raise exception 'Enter your real company name' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists employer_profiles_guard_company_name on public.employer_profiles;
create trigger employer_profiles_guard_company_name
  before insert or update of company_name on public.employer_profiles
  for each row execute function public.guard_company_name();

create or replace function public.guard_job_title()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT' or new.title is distinct from old.title)
     and private.is_placeholder_text(new.title) then
    raise exception 'Enter the real job title' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists jobs_guard_title on public.jobs;
create trigger jobs_guard_title
  before insert or update of title on public.jobs
  for each row execute function public.guard_job_title();

-- Trigger functions are not callable over the API (as in harden_trigger_function_grants).
revoke execute on function public.guard_employer_verification() from public, anon, authenticated;
revoke execute on function public.guard_company_name() from public, anon, authenticated;
revoke execute on function public.guard_job_title() from public, anon, authenticated;
