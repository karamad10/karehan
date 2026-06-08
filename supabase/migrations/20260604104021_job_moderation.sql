alter table public.jobs
  add column if not exists hidden_by_admin boolean not null default false,
  add column if not exists moderation_reason text;

-- Replace the public feed policy so admin-hidden jobs disappear from seekers.
drop policy if exists "read active jobs" on public.jobs;
create policy "read active jobs" on public.jobs
  for select to authenticated
  using (status = 'active' and hidden_by_admin = false);
