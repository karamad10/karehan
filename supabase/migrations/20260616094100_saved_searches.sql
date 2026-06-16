-- Saved job searches → push job alerts. A seeker stores a search (keyword +
-- filters); when a new active job matches, they get a `job_alert` notification
-- (which the existing notifications→push pipeline delivers).

create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  keyword text,
  category text,
  employment_type text,
  location_mode text,
  salary_min integer,
  created_at timestamptz not null default now()
);
create index if not exists saved_searches_user_idx on public.saved_searches(user_id, created_at desc);

grant select, insert, delete on public.saved_searches to authenticated;
alter table public.saved_searches enable row level security;

drop policy if exists "own saved searches" on public.saved_searches;
create policy "own saved searches" on public.saved_searches
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Notify every saved search that matches a newly-active job.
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
    return new; -- already active; don't re-alert on unrelated edits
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
  where s.user_id <> new.employer_id
    and (s.keyword is null or new.title ilike '%' || s.keyword || '%' or new.description ilike '%' || s.keyword || '%')
    and (s.category is null or new.category = s.category)
    and (s.employment_type is null or new.employment_type::text = s.employment_type)
    and (s.location_mode is null or new.location_mode::text = s.location_mode)
    and (s.salary_min is null or new.salary_min >= s.salary_min);

  return new;
end;
$$;

drop trigger if exists jobs_notify_alerts on public.jobs;
create trigger jobs_notify_alerts
  after insert or update of status on public.jobs
  for each row execute function public.notify_job_alerts();
