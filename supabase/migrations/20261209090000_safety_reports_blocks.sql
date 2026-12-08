-- Safety for user-generated content (App Store guideline 1.2).
--
-- Apple rejected iOS 1.0 asking, among other things, to see "the required
-- content reporting and blocking mechanisms". Posts, messages and profiles are
-- user-generated, so the app needs:
--   1. a way to report objectionable content   -> content_reports + report_content()
--   2. a way to block abusive users            -> user_blocks (+ RLS and send guards)
--   3. a filter on what can be published       -> private.contains_objectionable()
--   4. the developer acting on reports         -> posts.hidden_by_admin, admin Reports page,
--                                                 auto-hide after 3 distinct reports

-- ── Blocks ──────────────────────────────────────────────────────────────────
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks(blocked_id);

alter table public.user_blocks enable row level security;
grant select, insert, delete on public.user_blocks to authenticated;

drop policy if exists "see own blocks" on public.user_blocks;
create policy "see own blocks" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
drop policy if exists "block as yourself" on public.user_blocks;
create policy "block as yourself" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
drop policy if exists "unblock your own" on public.user_blocks;
create policy "unblock your own" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- Either side blocking the other. Security definer: the blocked person can't
-- read the block row, but still has to be kept out.
create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select a is not null and b is not null and exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;
revoke all on function private.is_blocked_between(uuid, uuid) from public;
grant execute on function private.is_blocked_between(uuid, uuid) to authenticated, service_role;

-- ── Objectionable-content filter ────────────────────────────────────────────
-- Deliberately short: slurs and explicit abuse only, so ordinary hiring talk is
-- never caught. English words match whole words; the Arabic entries are
-- phrases that have no innocent reading.
create or replace function private.contains_objectionable(p text)
returns boolean
language sql
immutable
as $$
  select coalesce(p, '') ~* '\m(fuck\w*|motherf\w*|cunts?|nigg(er|a)s?|fag(got)?s?|retard(ed|s)?|whores?|sluts?|bitch(es)?|pussy|porn\w*|kys)\M'
      or coalesce(p, '') ~* 'kill\s+yourself'
      or coalesce(p, '') ~ '(شرموط|منيوك|قحبة|كس امك|كس أمك|كس اختك|كس أختك)';
$$;
grant execute on function private.contains_objectionable(text) to authenticated, service_role;

create or replace function private.reject_objectionable_body()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if private.contains_objectionable(new.body) then
    raise exception 'objectionable_content'
      using errcode = 'P0001',
            hint = 'This text breaks the community rules. Please edit it and try again.';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_reject_objectionable on public.posts;
create trigger posts_reject_objectionable
  before insert or update of body on public.posts
  for each row execute function private.reject_objectionable_body();

drop trigger if exists messages_reject_objectionable on public.messages;
create trigger messages_reject_objectionable
  before insert on public.messages
  for each row execute function private.reject_objectionable_body();

-- ── Posts: admin hide + blocked authors disappear ───────────────────────────
alter table public.posts
  add column if not exists hidden_by_admin boolean not null default false,
  add column if not exists moderation_reason text;

create or replace function public.guard_post_moderation_columns()
returns trigger language plpgsql set search_path = public as $$
begin
  -- The admin (service role) and report_content() (runs as the owner) may
  -- change these; an author editing their own post may not.
  if current_user not in ('service_role', 'postgres') then
    new.hidden_by_admin := old.hidden_by_admin;
    new.moderation_reason := old.moderation_reason;
  end if;
  return new;
end; $$;

drop trigger if exists posts_guard_moderation on public.posts;
create trigger posts_guard_moderation
  before update on public.posts
  for each row execute function public.guard_post_moderation_columns();

drop policy if exists "read posts" on public.posts;
create policy "read posts" on public.posts
  for select to authenticated
  using (
    author_id = (select auth.uid())
    or (
      hidden_by_admin = false
      and not private.is_blocked_between((select auth.uid()), author_id)
    )
  );

-- ── Messages: no new threads or messages across a block ─────────────────────
drop policy if exists "thread participants read" on public.message_threads;
create policy "thread participants read" on public.message_threads
  for select to authenticated
  using (
    ((select auth.uid()) = participant_a_id or (select auth.uid()) = participant_b_id)
    and not private.is_blocked_between(participant_a_id, participant_b_id)
  );

create or replace function private.reject_blocked_thread()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if private.is_blocked_between(new.participant_a_id, new.participant_b_id) then
    raise exception 'blocked_user' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists message_threads_reject_blocked on public.message_threads;
create trigger message_threads_reject_blocked
  before insert on public.message_threads
  for each row execute function private.reject_blocked_thread();

create or replace function private.reject_blocked_message()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  t public.message_threads%rowtype;
begin
  select * into t from public.message_threads where id = new.thread_id;
  if t.id is not null and private.is_blocked_between(t.participant_a_id, t.participant_b_id) then
    raise exception 'blocked_user' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists messages_reject_blocked on public.messages;
create trigger messages_reject_blocked
  before insert on public.messages
  for each row execute function private.reject_blocked_message();

-- ── Reports ─────────────────────────────────────────────────────────────────
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'message', 'thread', 'profile', 'job')),
  target_id uuid not null,
  -- The person responsible for the reported content, resolved server-side.
  target_user_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'hate', 'sexual', 'violence', 'scam', 'fake', 'other')),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  admin_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target_type, target_id)
);
create index if not exists content_reports_open_idx on public.content_reports(status, created_at desc);
create index if not exists content_reports_target_idx on public.content_reports(target_type, target_id);

alter table public.content_reports enable row level security;
grant select on public.content_reports to authenticated;
-- Inserts go through report_content() only.
drop policy if exists "see own reports" on public.content_reports;
create policy "see own reports" on public.content_reports
  for select to authenticated using (reporter_id = (select auth.uid()));

-- Report something. Returns the report id. Reporting the same thing twice
-- updates the reason instead of failing. A post reported by three different
-- people is hidden at once, before an admin has looked.
create or replace function public.report_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_id uuid;
  v_count int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Resolve who is responsible, and make sure the reporter can actually see it.
  if p_target_type = 'post' then
    select author_id into v_owner from public.posts where id = p_target_id;
  elsif p_target_type = 'message' then
    select m.sender_id into v_owner
    from public.messages m join public.message_threads t on t.id = m.thread_id
    where m.id = p_target_id and v_uid in (t.participant_a_id, t.participant_b_id);
  elsif p_target_type = 'thread' then
    select case when participant_a_id = v_uid then participant_b_id else participant_a_id end into v_owner
    from public.message_threads where id = p_target_id and v_uid in (participant_a_id, participant_b_id);
  elsif p_target_type = 'profile' then
    select id into v_owner from public.profiles where id = p_target_id;
  elsif p_target_type = 'job' then
    select employer_id into v_owner from public.jobs where id = p_target_id;
  else
    raise exception 'invalid_target' using errcode = '22023';
  end if;

  if v_owner is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if v_owner = v_uid then
    raise exception 'cannot_report_self' using errcode = '22023';
  end if;

  insert into public.content_reports (reporter_id, target_type, target_id, target_user_id, reason, details)
  values (v_uid, p_target_type, p_target_id, v_owner, p_reason, nullif(btrim(coalesce(p_details, '')), ''))
  on conflict (reporter_id, target_type, target_id)
    do update set reason = excluded.reason, details = excluded.details, status = 'open', resolved_at = null
  returning id into v_id;

  if p_target_type = 'post' then
    select count(distinct reporter_id) into v_count
    from public.content_reports where target_type = 'post' and target_id = p_target_id and status = 'open';
    if v_count >= 3 then
      update public.posts
      set hidden_by_admin = true, moderation_reason = 'Hidden automatically after 3 reports'
      where id = p_target_id;
    end if;
  end if;

  return v_id;
end;
$$;
revoke all on function public.report_content(text, uuid, text, text) from public, anon;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;

-- The Blocked users list. Profiles RLS hides most people's rows from each
-- other, so the names come from here: only for people you have blocked, and
-- only what the list shows.
create or replace function public.my_blocked_users()
returns table (id uuid, name text, avatar_url text, role public.user_role, blocked_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         coalesce(nullif(btrim(ep.company_name), ''), nullif(btrim(p.full_name), '')) as name,
         coalesce(ep.logo_url, p.avatar_url) as avatar_url,
         p.role,
         b.created_at as blocked_at
  from public.user_blocks b
  join public.profiles p on p.id = b.blocked_id
  left join public.employer_profiles ep on ep.profile_id = p.id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;
revoke all on function public.my_blocked_users() from public, anon;
grant execute on function public.my_blocked_users() to authenticated;
