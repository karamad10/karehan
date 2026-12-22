-- B2 · Admin roles (pre-launch register K114, K139, K127, K115).
--
-- Every admin could do everything. Now each admin has one of three roles:
--   owner       everything, including app settings, maintenance mode, prices,
--               announcements, testers and test-data tools
--   operations  day-to-day moderation: people, jobs, reports, skills
--   viewer      read-only: can open the pages, can't change anything
--
-- The admin site reads data with the service key after requireAdmin(), so the
-- role is enforced there (apps/admin/lib/requireAdmin.ts), together with the
-- two-factor code (aal2). This column is the single source of the role.

create type public.admin_role as enum ('owner', 'operations', 'viewer');

alter table public.profiles add column admin_role public.admin_role;

comment on column public.profiles.admin_role is
  'Admin site permission level (B2). Only meaningful when role = admin; null counts as viewer. Changed only by the service role.';

-- Today's admins keep what they have.
update public.profiles set admin_role = 'owner' where role = 'admin' and admin_role is null;

-- Only the service role (admin server, dashboard) may change it, like role and status.
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('service_role', 'postgres') then
    new.role := old.role;
    new.status := old.status;
    new.is_demo := old.is_demo;
    new.admin_role := old.admin_role;
  end if;
  return new;
end;
$$;
