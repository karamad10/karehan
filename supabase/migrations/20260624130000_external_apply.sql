-- External apply: a job may link to an off-platform application URL. When a
-- seeker uses it we still record an application row flagged is_external so it
-- shows under their "External" tab. No RLS changes (existing applications
-- policies already scope inserts/reads to the seeker and the job's employer).
alter table public.jobs
  add column if not exists apply_url text;

alter table public.applications
  add column if not exists is_external boolean not null default false;

-- External applies are tracked for the seeker only; don't notify the employer's
-- in-app pipeline (they receive the application on their own site).
create or replace function public.notify_application_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare emp uuid; jt text; nm text;
begin
  if new.is_external then
    return new;
  end if;
  select j.employer_id, j.title into emp, jt from public.jobs j where j.id = new.job_id;
  select full_name into nm from public.profiles where id = new.seeker_id;
  insert into public.notifications (user_id, type, title, body, data)
  values (emp, 'application_received', 'New applicant',
          coalesce(nm,'Someone') || ' applied to ' || coalesce(jt,'your job') || '.',
          jsonb_build_object('applicationId', new.id, 'jobId', new.job_id));
  return new;
end; $$;
