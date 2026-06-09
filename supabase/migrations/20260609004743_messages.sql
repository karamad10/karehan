create table public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_application_created_idx on public.messages (application_id, created_at);

alter table public.messages enable row level security;

create policy "participant reads messages" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

create policy "participant sends messages" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

create policy "recipient marks read" on public.messages
  for update to authenticated using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())))
  with check (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = messages.application_id
        and (a.seeker_id = auth.uid() or j.employer_id = auth.uid())));

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when others then null;
end $$;

-- Hard-lock every column except read_at on update (the only legitimate update is
-- the recipient marking a message read; RLS gates rows, not columns).
create or replace function public.messages_lock_columns()
returns trigger language plpgsql as $$
begin
  if new.id is distinct from old.id
     or new.application_id is distinct from old.application_id
     or new.sender_id is distinct from old.sender_id
     or new.body is distinct from old.body
     or new.created_at is distinct from old.created_at then
    raise exception 'messages: only read_at may be updated';
  end if;
  return new;
end; $$;

create trigger messages_lock_columns
  before update on public.messages
  for each row execute function public.messages_lock_columns();
