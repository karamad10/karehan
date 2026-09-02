-- Client companies for the employer admin console.
--
-- An agency-style employer recruits on behalf of other companies. Those client
-- companies are not TalentSouq accounts: they have no login, no jobs of their
-- own, and no presence in the marketplace. They exist so an organization can
-- organize its own hiring work by client. That is why this is a lightweight
-- table owned by an organization rather than a row in `organizations` (which
-- is a membership stub) or `employer_profiles` (which is 1:1 with a login).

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

-- Read: any member of the owning organization. Write: only members holding
-- `org.manage_members` (owner/admin), matching how the roster and invites are
-- already gated. No `anon` grant: client companies are internal, unlike
-- company_media which backs a public career page.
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

-- Optional attribution of an existing vacancy to a client company. Nullable and
-- unread by the mobile app, so every current job row and every shipped client
-- keeps working unchanged. `on delete set null` means removing a client company
-- never removes the jobs recruited for it.
alter table public.jobs
  add column if not exists client_company_id uuid
  references public.client_companies(id) on delete set null;

create index if not exists jobs_client_company_idx
  on public.jobs(client_company_id) where client_company_id is not null;
