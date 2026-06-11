create schema if not exists private;

create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  participant_a_id uuid not null references public.profiles(id) on delete cascade,
  participant_b_id uuid not null references public.profiles(id) on delete cascade,
  seeker_id uuid references public.job_seeker_profiles(profile_id) on delete cascade,
  employer_id uuid references public.employer_profiles(profile_id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  premium_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (participant_a_id <> participant_b_id),
  check (
    (job_id is not null and seeker_id is not null and employer_id is not null and post_id is null)
    or (post_id is not null and job_id is null and seeker_id is null and employer_id is null)
  )
);

alter table public.message_threads
  add column if not exists participant_a_id uuid references public.profiles(id) on delete cascade,
  add column if not exists participant_b_id uuid references public.profiles(id) on delete cascade,
  add column if not exists seeker_id uuid references public.job_seeker_profiles(profile_id) on delete cascade,
  add column if not exists employer_id uuid references public.employer_profiles(profile_id) on delete cascade,
  add column if not exists job_id uuid references public.jobs(id) on delete cascade,
  add column if not exists post_id uuid references public.posts(id) on delete cascade,
  add column if not exists premium_pinned boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

alter table public.message_threads
  alter column seeker_id drop not null,
  alter column employer_id drop not null,
  alter column job_id drop not null;

update public.message_threads
set
  participant_a_id = case
    when seeker_id::text < employer_id::text then seeker_id
    else employer_id
  end,
  participant_b_id = case
    when seeker_id::text < employer_id::text then employer_id
    else seeker_id
  end
where (participant_a_id is null or participant_b_id is null)
  and seeker_id is not null
  and employer_id is not null;

alter table public.message_threads
  alter column participant_a_id set not null,
  alter column participant_b_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'message_threads_participants_distinct'
      and conrelid = 'public.message_threads'::regclass
  ) then
    alter table public.message_threads
      add constraint message_threads_participants_distinct
      check (participant_a_id <> participant_b_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'message_threads_context_check'
      and conrelid = 'public.message_threads'::regclass
  ) then
    alter table public.message_threads
      add constraint message_threads_context_check
      check (
        (job_id is not null and seeker_id is not null and employer_id is not null and post_id is null)
        or (post_id is not null and job_id is null and seeker_id is null and employer_id is null)
      );
  end if;
end $$;

create unique index if not exists message_threads_application_key
  on public.message_threads(seeker_id, employer_id, job_id)
  where job_id is not null;
create unique index if not exists message_threads_post_key
  on public.message_threads(post_id, participant_a_id, participant_b_id)
  where post_id is not null;
create index if not exists message_threads_participant_a_idx on public.message_threads(participant_a_id, premium_pinned desc, updated_at desc);
create index if not exists message_threads_participant_b_idx on public.message_threads(participant_b_id, premium_pinned desc, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_thread_idx on public.messages(thread_id, created_at desc);

grant select, insert on public.message_threads to authenticated;
grant select, insert on public.messages to authenticated;

create or replace function private.is_user_premium(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.employer_id = p_user_id
      and s.plan = 'pro'
      and s.status in ('active', 'trialing')
  );
$$;

create or replace function private.set_message_thread_premium()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  new.premium_pinned :=
    private.is_user_premium(new.participant_a_id)
    or private.is_user_premium(new.participant_b_id);
  return new;
end;
$$;

drop trigger if exists message_threads_set_premium on public.message_threads;
create trigger message_threads_set_premium
  before insert or update of participant_a_id, participant_b_id on public.message_threads
  for each row execute function private.set_message_thread_premium();

create or replace function private.refresh_message_thread_premium_from_subscription()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  target_employer uuid;
begin
  target_employer := coalesce(new.employer_id, old.employer_id);
  update public.message_threads
    set premium_pinned =
      private.is_user_premium(participant_a_id)
      or private.is_user_premium(participant_b_id)
  where participant_a_id = target_employer or participant_b_id = target_employer;
  return coalesce(new, old);
end;
$$;

drop trigger if exists subscriptions_refresh_message_threads on public.subscriptions;
create trigger subscriptions_refresh_message_threads
  after insert or update of plan, status or delete on public.subscriptions
  for each row execute function private.refresh_message_thread_premium_from_subscription();

create or replace function private.touch_message_thread()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.message_threads
    set updated_at = new.created_at
    where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists messages_touch_thread on public.messages;
create trigger messages_touch_thread
  after insert on public.messages
  for each row execute function private.touch_message_thread();

alter table public.message_threads enable row level security;
alter table public.messages enable row level security;

drop policy if exists "thread participants read" on public.message_threads;
create policy "thread participants read" on public.message_threads
  for select to authenticated
  using (auth.uid() = participant_a_id or auth.uid() = participant_b_id);

drop policy if exists "thread participants create valid thread" on public.message_threads;
drop policy if exists "thread participants create from application" on public.message_threads;
create policy "thread participants create valid thread" on public.message_threads
  for insert to authenticated
  with check (
    (auth.uid() = participant_a_id or auth.uid() = participant_b_id)
    and participant_a_id <> participant_b_id
    and (
      (
        job_id is not null
        and seeker_id is not null
        and employer_id is not null
        and post_id is null
        and exists (
          select 1
          from public.applications a
          join public.jobs j on j.id = a.job_id
          where a.seeker_id = message_threads.seeker_id
            and j.employer_id = message_threads.employer_id
            and a.job_id = message_threads.job_id
            and ((participant_a_id = a.seeker_id and participant_b_id = j.employer_id)
              or (participant_a_id = j.employer_id and participant_b_id = a.seeker_id))
        )
      )
      or (
        post_id is not null
        and job_id is null
        and seeker_id is null
        and employer_id is null
        and exists (
          select 1
          from public.posts p
          where p.id = message_threads.post_id
            and (p.author_id = participant_a_id or p.author_id = participant_b_id)
        )
      )
    )
  );

drop policy if exists "message participants read" on public.messages;
create policy "message participants read" on public.messages
  for select to authenticated
  using (
    exists (
      select 1
      from public.message_threads mt
      where mt.id = messages.thread_id
        and (mt.participant_a_id = auth.uid() or mt.participant_b_id = auth.uid())
    )
  );

drop policy if exists "message participants send" on public.messages;
create policy "message participants send" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1
      from public.message_threads mt
      where mt.id = messages.thread_id
        and (mt.participant_a_id = auth.uid() or mt.participant_b_id = auth.uid())
    )
  );

drop policy if exists "message participants read profiles" on public.profiles;
create policy "message participants read profiles" on public.profiles
  for select to authenticated
  using (
    exists (
      select 1
      from public.message_threads mt
      where (mt.participant_a_id = auth.uid() or mt.participant_b_id = auth.uid())
        and (mt.participant_a_id = profiles.id or mt.participant_b_id = profiles.id)
    )
  );

create or replace function public.get_or_create_message_thread(p_application_id uuid)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  app_seeker_id uuid;
  app_employer_id uuid;
  app_job_id uuid;
  first_participant uuid;
  second_participant uuid;
  thread_id uuid;
begin
  select a.seeker_id, j.employer_id, j.id
    into app_seeker_id, app_employer_id, app_job_id
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = p_application_id
    and (a.seeker_id = auth.uid() or j.employer_id = auth.uid());

  if app_job_id is null then
    raise exception 'Application is not available for messaging';
  end if;

  if app_seeker_id::text < app_employer_id::text then
    first_participant := app_seeker_id;
    second_participant := app_employer_id;
  else
    first_participant := app_employer_id;
    second_participant := app_seeker_id;
  end if;

  begin
    insert into public.message_threads (
      participant_a_id,
      participant_b_id,
      seeker_id,
      employer_id,
      job_id
    )
    values (
      first_participant,
      second_participant,
      app_seeker_id,
      app_employer_id,
      app_job_id
    )
    returning id into thread_id;
  exception when unique_violation then
    select id into thread_id
    from public.message_threads
    where seeker_id = app_seeker_id
      and employer_id = app_employer_id
      and job_id = app_job_id;
  end;

  return thread_id;
end;
$$;

create or replace function public.get_or_create_post_message_thread(p_post_id uuid)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  post_author_id uuid;
  first_participant uuid;
  second_participant uuid;
  thread_id uuid;
begin
  select p.author_id into post_author_id
  from public.posts p
  where p.id = p_post_id;

  if post_author_id is null then
    raise exception 'Post is not available for messaging';
  end if;

  if post_author_id = auth.uid() then
    raise exception 'You cannot message yourself';
  end if;

  if auth.uid()::text < post_author_id::text then
    first_participant := auth.uid();
    second_participant := post_author_id;
  else
    first_participant := post_author_id;
    second_participant := auth.uid();
  end if;

  begin
    insert into public.message_threads (
      participant_a_id,
      participant_b_id,
      post_id
    )
    values (
      first_participant,
      second_participant,
      p_post_id
    )
    returning id into thread_id;
  exception when unique_violation then
    select id into thread_id
    from public.message_threads
    where post_id = p_post_id
      and participant_a_id = first_participant
      and participant_b_id = second_participant;
  end;

  return thread_id;
end;
$$;

grant execute on function public.get_or_create_message_thread(uuid) to authenticated;
grant execute on function public.get_or_create_post_message_thread(uuid) to authenticated;
