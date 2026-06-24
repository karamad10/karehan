-- Lightweight in-app feedback (e.g. "Was your applied-job status helpful?").
-- One answer per user per topic; re-answering upserts. Owner-only RLS.
create table if not exists public.app_feedback (
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  helpful boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, topic)
);

alter table public.app_feedback enable row level security;

create policy "own feedback read" on public.app_feedback
  for select to authenticated using (user_id = auth.uid());
create policy "own feedback insert" on public.app_feedback
  for insert to authenticated with check (user_id = auth.uid());
create policy "own feedback update" on public.app_feedback
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
