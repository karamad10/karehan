-- Server-side message read tracking for cross-device unread sync.
-- Replaces the client-side SecureStore implementation.

create table if not exists message_thread_reads (
  user_id   uuid        not null references auth.users(id) on delete cascade,
  thread_id uuid        not null references message_threads(id) on delete cascade,
  last_read_at timestamptz not null,
  primary key (user_id, thread_id)
);

alter table message_thread_reads enable row level security;

create policy "users manage own reads"
  on message_thread_reads
  for all
  using  (auth.uid() = user_id)
  with check (auth.uid() = user_id);
