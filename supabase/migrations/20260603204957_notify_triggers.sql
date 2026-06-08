create or replace function public.notify_application_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare emp uuid; jt text; nm text;
begin
  select j.employer_id, j.title into emp, jt from public.jobs j where j.id = new.job_id;
  select full_name into nm from public.profiles where id = new.seeker_id;
  insert into public.notifications (user_id, type, title, body, data)
  values (emp, 'application_received', 'New applicant',
          coalesce(nm,'Someone') || ' applied to ' || coalesce(jt,'your job') || '.',
          jsonb_build_object('applicationId', new.id, 'jobId', new.job_id));
  return new;
end; $$;
create trigger applications_notify_received
  after insert on public.applications for each row execute function public.notify_application_received();

create or replace function public.notify_status_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare cn text; jt text;
begin
  if new.status is distinct from old.status then
    select ep.company_name, j.title into cn, jt
      from public.jobs j join public.employer_profiles ep on ep.profile_id = j.employer_id
      where j.id = new.job_id;
    insert into public.notifications (user_id, type, title, body, data)
    values (new.seeker_id, 'status_update', 'Application update',
            coalesce(cn,'An employer') || ' moved you to ' || replace(new.status::text,'_',' ') || ' for ' || coalesce(jt,'a role') || '.',
            jsonb_build_object('applicationId', new.id, 'jobId', new.job_id));
  end if;
  return new;
end; $$;
create trigger applications_notify_status
  after update on public.applications for each row execute function public.notify_status_update();
