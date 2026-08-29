-- Talent Search saved searches + CV folders (spec Section 1) and the
-- Assessment Center (spec Section 6).
--
-- All four tables are scoped to the ORGANIZATION, not the individual, so a
-- recruiter's saved search and a colleague's CV folder are the same team's
-- assets. See 20260829130000_organizations.sql for the ownership model.

-- ── Saved candidate searches ───────────────────────────────────────────────
-- Distinct from public.saved_searches, which is seeker-facing and stores JOB
-- filters keyed to a user. This stores CANDIDATE queries keyed to an org, so
-- reusing that table would have conflated two different things.
create table if not exists public.candidate_searches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  label text not null check (char_length(label) between 1 and 120),
  -- The whole filter set as the search screen produced it. JSONB rather than a
  -- column per filter: the candidate filters change often, and a saved search
  -- should not need a migration every time one is added.
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists candidate_searches_org_idx
  on public.candidate_searches(organization_id, created_at desc);

grant select, insert, update, delete on public.candidate_searches to authenticated;
alter table public.candidate_searches enable row level security;

drop policy if exists "org reads candidate searches" on public.candidate_searches;
create policy "org reads candidate searches" on public.candidate_searches
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "searchers manage candidate searches" on public.candidate_searches;
create policy "searchers manage candidate searches" on public.candidate_searches
  for all to authenticated
  using (private.has_org_permission(organization_id, 'candidates.search'))
  with check (private.has_org_permission(organization_id, 'candidates.search'));


-- ── CV folders ─────────────────────────────────────────────────────────────
create table if not exists public.cv_folders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);
create index if not exists cv_folders_org_idx on public.cv_folders(organization_id, created_at desc);

create table if not exists public.cv_folder_items (
  folder_id uuid not null references public.cv_folders(id) on delete cascade,
  -- The candidate, not an application: a folder is for shortlisting people the
  -- org found by search, who may never have applied to anything.
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  added_by uuid references public.profiles(id) on delete set null,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  primary key (folder_id, seeker_id)
);

grant select, insert, update, delete on public.cv_folders to authenticated;
grant select, insert, update, delete on public.cv_folder_items to authenticated;
alter table public.cv_folders enable row level security;
alter table public.cv_folder_items enable row level security;

drop policy if exists "org reads cv folders" on public.cv_folders;
create policy "org reads cv folders" on public.cv_folders
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "searchers manage cv folders" on public.cv_folders;
create policy "searchers manage cv folders" on public.cv_folders
  for all to authenticated
  using (private.has_org_permission(organization_id, 'candidates.search'))
  with check (private.has_org_permission(organization_id, 'candidates.search'));

create or replace function private.owns_cv_folder(p_folder uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cv_folders f
    where f.id = p_folder and private.has_org_permission(f.organization_id, 'candidates.search')
  );
$$;
revoke execute on function private.owns_cv_folder(uuid) from public, anon;
grant execute on function private.owns_cv_folder(uuid) to authenticated;

drop policy if exists "org reads folder items" on public.cv_folder_items;
create policy "org reads folder items" on public.cv_folder_items
  for select to authenticated
  using (exists (select 1 from public.cv_folders f
                 where f.id = folder_id and private.is_org_member(f.organization_id)));

drop policy if exists "searchers manage folder items" on public.cv_folder_items;
create policy "searchers manage folder items" on public.cv_folder_items
  for all to authenticated
  using (private.owns_cv_folder(folder_id))
  with check (private.owns_cv_folder(folder_id));


-- ── Assessment Center ──────────────────────────────────────────────────────
-- Provider-agnostic by decision: the app does not integrate any vendor's API.
-- It records that an assessment was sent, hands the candidate off to whatever
-- URL the provider gives, and accepts a result back through a webhook. Swapping
-- vendors is a row in `assessment_templates`, not a code change.

create table if not exists public.assessment_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  -- The spec's four types.
  kind text not null check (kind in ('psychometric', 'technical', 'english', 'video')),
  provider text not null check (char_length(provider) between 1 and 80),
  -- Where to send the candidate. `{token}` in the URL is replaced with the
  -- invitation's token at handoff time.
  launch_url text not null,
  created_at timestamptz not null default now()
);
create index if not exists assessment_templates_org_idx on public.assessment_templates(organization_id);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  template_id uuid references public.assessment_templates(id) on delete set null,
  application_id uuid references public.applications(id) on delete cascade,
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'sent'
    check (status in ('sent', 'started', 'completed', 'expired', 'canceled')),
  -- Opaque handle the provider echoes back on its webhook.
  provider_ref text,
  score numeric,
  max_score numeric,
  result_url text,
  sent_by uuid references public.profiles(id) on delete set null,
  sent_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists assessments_org_idx on public.assessments(organization_id, sent_at desc);
create index if not exists assessments_application_idx on public.assessments(application_id);
create unique index if not exists assessments_provider_ref_idx
  on public.assessments(provider_ref) where provider_ref is not null;

drop trigger if exists assessments_set_updated_at on public.assessments;
create trigger assessments_set_updated_at
  before update on public.assessments
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.assessment_templates to authenticated;
grant select, insert, update on public.assessments to authenticated;
alter table public.assessment_templates enable row level security;
alter table public.assessments enable row level security;

drop policy if exists "org reads assessment templates" on public.assessment_templates;
create policy "org reads assessment templates" on public.assessment_templates
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "org manages assessment templates" on public.assessment_templates;
create policy "org manages assessment templates" on public.assessment_templates
  for all to authenticated
  using (private.has_org_permission(organization_id, 'assessments.manage'))
  with check (private.has_org_permission(organization_id, 'assessments.manage'));

drop policy if exists "org reads assessments" on public.assessments;
create policy "org reads assessments" on public.assessments
  for select to authenticated using (private.is_org_member(organization_id));

-- The candidate can see assessments addressed to them.
drop policy if exists "seeker reads own assessments" on public.assessments;
create policy "seeker reads own assessments" on public.assessments
  for select to authenticated using (seeker_id = (select auth.uid()));

drop policy if exists "org sends assessments" on public.assessments;
create policy "org sends assessments" on public.assessments
  for insert to authenticated
  with check (private.has_org_permission(organization_id, 'assessments.manage'));

drop policy if exists "org updates assessments" on public.assessments;
create policy "org updates assessments" on public.assessments
  for update to authenticated
  using (private.has_org_permission(organization_id, 'assessments.manage'))
  with check (private.has_org_permission(organization_id, 'assessments.manage'));
