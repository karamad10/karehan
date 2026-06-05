alter type public.notification_type add value if not exists 'broadcast';

create table public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  segment text not null,
  sent_count int not null default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.broadcasts enable row level security;
-- No authenticated policy: only the service-role admin backend reads/writes this.
