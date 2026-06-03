-- Guard against self privilege-escalation on profiles.
-- Normal authenticated users may not change their own role or status.
-- Only service_role (admin/server operations) is permitted to modify those columns.
-- This is a BEFORE UPDATE trigger so it silently preserves old values rather than
-- erroring, meaning a legitimate full_name / avatar_url update still succeeds.
--
-- IMPORTANT: This function must be SECURITY INVOKER (the default), NOT security definer.
-- With security definer, current_user is always the function owner (postgres), making
-- the role check useless. With security invoker, current_user reflects the PostgREST
-- caller: 'authenticated' for logged-in users, 'service_role' for the service key.

create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- service_role (admin/server) may change anything; normal users may not touch role/status
  if current_user <> 'service_role' then
    new.role   := old.role;
    new.status := old.status;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_privileged
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();
