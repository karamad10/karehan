-- Preserve the original scalar columns for compatibility with installed app
-- versions while allowing new clients to persist complete multi-select filters.
alter table public.saved_searches
  add column if not exists categories text[],
  add column if not exists employment_types text[],
  add column if not exists location_modes text[];

update public.saved_searches
set
  categories = coalesce(categories, case when category is null then null else array[category] end),
  employment_types = coalesce(employment_types, case when employment_type is null then null else array[employment_type] end),
  location_modes = coalesce(location_modes, case when location_mode is null then null else array[location_mode] end)
where categories is null
   or employment_types is null
   or location_modes is null;

create or replace function public.notify_job_alerts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status <> 'active' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'active' then
    return new;
  end if;

  insert into public.notifications (user_id, type, title, body, data)
  select
    s.user_id,
    'job_alert',
    'New job for you',
    new.title || coalesce(' · ' || ep.company_name, ''),
    jsonb_build_object('jobId', new.id)
  from public.saved_searches s
  left join public.employer_profiles ep on ep.profile_id = new.employer_id
  left join public.notification_preferences np on np.user_id = s.user_id
  where s.user_id <> new.employer_id
    and (np.user_id is null or (np.push_enabled and np.job_alerts))
    and (s.keyword is null or new.title ilike '%' || s.keyword || '%' or new.description ilike '%' || s.keyword || '%')
    and (
      (coalesce(cardinality(s.categories), 0) = 0 and s.category is null)
      or new.category = any(coalesce(nullif(s.categories, '{}'::text[]), array[s.category]))
    )
    and (
      (coalesce(cardinality(s.employment_types), 0) = 0 and s.employment_type is null)
      or new.employment_type::text = any(coalesce(nullif(s.employment_types, '{}'::text[]), array[s.employment_type]))
    )
    and (
      (coalesce(cardinality(s.location_modes), 0) = 0 and s.location_mode is null)
      or new.location_mode::text = any(coalesce(nullif(s.location_modes, '{}'::text[]), array[s.location_mode]))
    )
    and (s.salary_min is null or new.salary_min >= s.salary_min);

  return new;
end;
$$;
