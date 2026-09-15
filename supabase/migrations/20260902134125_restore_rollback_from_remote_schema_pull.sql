-- Repairs the damage done by 20260902132322_remote_schema.sql.
--
-- WHAT HAPPENED
--
-- `20260902132322_remote_schema.sql` was produced by `supabase db pull` run
-- against a local database that was BEHIND the remote one. A pull writes the
-- diff needed to turn local into remote, so running it the wrong way round
-- produced a migration that does the exact opposite of three already-shipped
-- features. It was committed and pushed, and in production it:
--
--   * dropped the `client_companies` table outright, with its indexes,
--     constraints, RLS policies and updated_at trigger  (20260902090000)
--   * dropped `jobs.client_company_id` and its foreign key                (ditto)
--   * rebuilt the `gender` enum WITHOUT 'prefer_not_to_say'  (20260901090000)
--   * dropped `posts_created_at_idx`, the chronological feed index
--                                                            (20260830020000)
--
-- Someone then ran `supabase db pull` a second time, which restored all of it
-- on the remote database and stamped version 20260902134125 into
-- `supabase_migrations.schema_migrations`. That file was never committed, so
-- the remote history carried a version with no local counterpart — which is
-- the "Remote migration versions not found in local migrations directory"
-- drift that blocked `pnpm run deploy`.
--
-- WHY THIS FILE, AND WHY THIS SQL
--
-- Production already has version 20260902134125 recorded, so `db push` skips
-- it: this file will never execute against production. Its only job is to make
-- a clean replay (`supabase db reset`, or a brand-new environment) finish in
-- the same state production is actually in. Without it, every fresh database
-- built from this repo would be missing the three features above, because
-- 132322 tears them down and nothing local builds them back.
--
-- The SQL is therefore NOT a byte-copy of what the second pull ran. That pull
-- was diffed against a stale local database and also emitted statements for
-- legacy `message_threads` constraints and indexes that appear in no migration
-- in this repo and do not exist in a clean replay — they would fail here. What
-- this file does instead is re-apply the three original migrations' own bodies,
-- which are already idempotent, so the end state matches and the intent stays
-- readable.
--
-- On grants: the recovered SQL also carried explicit anon/service_role grants on
-- `client_companies`. They are not reproduced here because they are not this
-- migration's doing — Supabase's ALTER DEFAULT PRIVILEGES hands every new table
-- in `public` to anon, authenticated and service_role, so a clean replay ends up
-- with exactly the same grants production has without restating them. Access is
-- gated by RLS regardless: the table has row level security enabled and all four
-- policies below are `to authenticated`, so anon reads nothing. (Verified
-- against production 2026-09-15: rls_enabled = true, policy roles =
-- authenticated.)
--
-- HOW TO NOT DO THIS AGAIN
--
-- `supabase db pull` is for adopting changes made on the remote into local. If
-- local is ahead, it generates a rollback. Always read a generated
-- `*_remote_schema.sql` before committing it, and if it contains `drop table`,
-- `drop column` or `drop index` for something you just shipped, delete it — you
-- pulled in the wrong direction. See SHORT-COMMANDS.md.

-- ── 20260830020000_posts_chronological_feed_index ──────────────────────────
create index if not exists posts_created_at_idx
  on public.posts (created_at desc);

-- ── 20260901090000_gender_prefer_not_to_say ────────────────────────────────
alter type public.gender add value if not exists 'prefer_not_to_say';

-- ── 20260902090000_client_companies ────────────────────────────────────────
create table if not exists public.client_companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  industry text check (char_length(industry) <= 120),
  website text check (char_length(website) <= 500),
  logo_url text,
  contact_name text check (char_length(contact_name) <= 120),
  contact_email text check (char_length(contact_email) <= 320),
  contact_phone text check (char_length(contact_phone) <= 40),
  notes text check (char_length(notes) <= 8000),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists client_companies_org_idx
  on public.client_companies(organization_id, status, name);

drop trigger if exists client_companies_set_updated_at on public.client_companies;
create trigger client_companies_set_updated_at
  before update on public.client_companies
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.client_companies to authenticated;
alter table public.client_companies enable row level security;

drop policy if exists "org reads client companies" on public.client_companies;
create policy "org reads client companies" on public.client_companies
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "org admins add client companies" on public.client_companies;
create policy "org admins add client companies" on public.client_companies
  for insert to authenticated
  with check (private.has_org_permission(organization_id, 'org.manage_members'));

drop policy if exists "org admins edit client companies" on public.client_companies;
create policy "org admins edit client companies" on public.client_companies
  for update to authenticated
  using (private.has_org_permission(organization_id, 'org.manage_members'))
  with check (private.has_org_permission(organization_id, 'org.manage_members'));

drop policy if exists "org admins remove client companies" on public.client_companies;
create policy "org admins remove client companies" on public.client_companies
  for delete to authenticated
  using (private.has_org_permission(organization_id, 'org.manage_members'));

alter table public.jobs
  add column if not exists client_company_id uuid
  references public.client_companies(id) on delete set null;

create index if not exists jobs_client_company_idx
  on public.jobs(client_company_id) where client_company_id is not null;
