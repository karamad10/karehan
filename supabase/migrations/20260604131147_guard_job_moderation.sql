create or replace function public.guard_job_moderation_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user <> 'service_role' then
    new.hidden_by_admin := old.hidden_by_admin;
    new.moderation_reason := old.moderation_reason;
  end if;
  return new;
end; $$;

create trigger jobs_guard_moderation
  before update on public.jobs
  for each row execute function public.guard_job_moderation_columns();
