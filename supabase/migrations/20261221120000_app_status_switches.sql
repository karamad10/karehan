-- Safety switches: maintenance mode and forced app update, plus an audit trail
-- for every platform setting change.
--
--   maintenance   {"enabled": false, "message_en": "", "message_ar": ""}
--                 When enabled, the app shows a "we'll be right back" screen to
--                 everyone except platform admins (so they can check things),
--                 and the admin site shows a banner.
--   app_versions  {"min_ios": "1.0.0", "min_android": "1.0.0",
--                  "latest_ios": "1.0.0", "latest_android": "1.0.0"}
--                 Below min: a blocking "Update required" screen with a store
--                 link. Below latest: a dismissible "Update available" prompt.
--                 Versions are the app's native version (runtimeVersion uses the
--                 appVersion policy), so every new store build must bump
--                 `version` in app.json for this to tell builds apart.
--
-- get_app_status() is callable before sign-in (anon): the app must be able to
-- show maintenance on its login screen. It returns only these two settings and
-- whether the caller is an admin, nothing else from app_settings.

insert into public.app_settings (key, value) values
  ('maintenance', '{"enabled": false, "message_en": "", "message_ar": ""}'::jsonb),
  ('app_versions', '{"min_ios": "1.0.0", "min_android": "1.0.0", "latest_ios": "1.0.0", "latest_android": "1.0.0"}'::jsonb)
on conflict (key) do nothing;

create or replace function public.get_app_status()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'maintenance', coalesce(
      (select value from public.app_settings where key = 'maintenance'),
      '{"enabled": false}'::jsonb),
    'versions', coalesce(
      (select value from public.app_settings where key = 'app_versions'),
      '{}'::jsonb),
    'is_admin', coalesce(
      (select p.role = 'admin' from public.profiles p where p.id = auth.uid()),
      false)
  );
$$;

revoke all on function public.get_app_status() from public;
grant execute on function public.get_app_status() to anon, authenticated, service_role;

-- Who changed which platform setting, and from what to what. Admin server
-- actions write with the service key, so auth.uid() is empty there: they set
-- app_settings.updated_by to the signed-in admin, and the trigger records it.
alter table public.app_settings add column if not exists updated_by uuid references auth.users(id) on delete set null;

create table if not exists public.app_settings_audit (
  id bigint generated always as identity primary key,
  key text not null,
  old_value jsonb,
  new_value jsonb,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

alter table public.app_settings_audit enable row level security;
-- No policies: only the service role (admin site) reads it.
revoke all on public.app_settings_audit from anon, authenticated;

create index if not exists app_settings_audit_key_changed_at on public.app_settings_audit (key, changed_at desc);

create or replace function public.audit_app_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.value is not distinct from old.value then
    return new;
  end if;
  insert into public.app_settings_audit (key, old_value, new_value, changed_by)
  values (
    new.key,
    case when tg_op = 'UPDATE' then old.value end,
    new.value,
    coalesce(new.updated_by, auth.uid())
  );
  return new;
end;
$$;

revoke all on function public.audit_app_settings() from public, anon, authenticated;

drop trigger if exists app_settings_audit on public.app_settings;
create trigger app_settings_audit
  after insert or update on public.app_settings
  for each row execute function public.audit_app_settings();
