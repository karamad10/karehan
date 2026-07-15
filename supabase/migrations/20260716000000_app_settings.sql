-- Platform-level feature settings, toggled from the admin dashboard.
-- Clients (mobile) read these to decide which optional features to show;
-- writes go through the admin app's service-role client only (no client-side
-- write policy on purpose — service_role bypasses RLS).

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

create policy "read app settings" on public.app_settings
  for select to authenticated using (true);

-- Gender preference on jobs is hidden by default; an admin can enable it.
insert into public.app_settings (key, value) values
  ('gender_preference_enabled', 'false'::jsonb)
on conflict (key) do nothing;
