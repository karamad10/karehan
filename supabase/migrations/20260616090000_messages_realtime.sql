-- Enable Supabase Realtime for messaging so the inbox, open conversations, and
-- the unread tab badge update live. The client subscribes to INSERTs on these
-- tables (src/messages/useMessages.ts → useMessagesRealtime); RLS already
-- restricts delivery to the threads each user participates in.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_threads'
  ) then
    alter publication supabase_realtime add table public.message_threads;
  end if;
end $$;
