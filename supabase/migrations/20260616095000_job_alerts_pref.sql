-- Add per-user job_alerts toggle to notification_preferences so seekers can
-- silence job match push notifications without deleting their saved searches.
alter table public.notification_preferences
  add column if not exists job_alerts boolean not null default true;

-- Respect the preference in the notify_job_alerts trigger: skip users who have
-- disabled job alerts or turned push off entirely.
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
    and (s.category is null or new.category = s.category)
    and (s.employment_type is null or new.employment_type::text = s.employment_type)
    and (s.location_mode is null or new.location_mode::text = s.location_mode)
    and (s.salary_min is null or new.salary_min >= s.salary_min);

  return new;
end;
$$;
