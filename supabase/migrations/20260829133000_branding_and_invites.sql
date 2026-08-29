-- Employer Branding (spec Section 7) and organization invitations (Section 9).

-- ── Company media: Employee Stories + Corporate Videos ─────────────────────
-- Videos are referenced by URL (YouTube/Vimeo) rather than uploaded: Supabase
-- Storage will serve a file but will not transcode one, so hosting video here
-- would ship an unplayable-on-some-devices feature.
create table if not exists public.company_media (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('story', 'video')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 8000),
  -- Stories: an uploaded image in the `company-media` bucket.
  image_url text,
  -- Videos: an external URL. Validated app-side against known hosts.
  video_url text,
  author_name text check (char_length(author_name) <= 120),
  author_role text check (char_length(author_role) <= 120),
  position integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_media_has_content check (
    (kind = 'story' and body is not null) or (kind = 'video' and video_url is not null)
  )
);
create index if not exists company_media_org_idx
  on public.company_media(organization_id, kind, position);

drop trigger if exists company_media_set_updated_at on public.company_media;
create trigger company_media_set_updated_at
  before update on public.company_media
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.company_media to authenticated;
alter table public.company_media enable row level security;

-- The career page is public: anonymous visitors read published rows. This is
-- the only employer-side table with an `anon` grant, and it is deliberately
-- limited to rows the org has chosen to publish.
grant select on public.company_media to anon;

drop policy if exists "published media is public" on public.company_media;
create policy "published media is public" on public.company_media
  for select to anon, authenticated
  using (is_published);

drop policy if exists "org reads own media" on public.company_media;
create policy "org reads own media" on public.company_media
  for select to authenticated using (private.is_org_member(organization_id));

drop policy if exists "org manages own media" on public.company_media;
create policy "org manages own media" on public.company_media
  for all to authenticated
  using (private.has_org_permission(organization_id, 'branding.manage'))
  with check (private.has_org_permission(organization_id, 'branding.manage'));

-- Career-page fields on the company profile itself.
alter table public.employer_profiles
  add column if not exists career_page_enabled boolean not null default false,
  add column if not exists career_page_slug text unique,
  add column if not exists career_page_headline text,
  add column if not exists career_page_intro text,
  add column if not exists cover_image_url text;

-- Slugs are in a public URL, so constrain the shape rather than trusting input.
alter table public.employer_profiles
  drop constraint if exists employer_profiles_slug_format;
alter table public.employer_profiles
  add constraint employer_profiles_slug_format
  check (career_page_slug is null or career_page_slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$');

-- Anonymous visitors may read the career-page columns of published pages.
-- A separate policy from the member-only one above; RLS is per-row, and the
-- career page exposes only orgs that switched it on.
grant select on public.employer_profiles to anon;
drop policy if exists "published career pages are public" on public.employer_profiles;
create policy "published career pages are public" on public.employer_profiles
  for select to anon, authenticated
  using (career_page_enabled);

-- Storage for story images / cover images.
insert into storage.buckets (id, name, public)
values ('company-media', 'company-media', true)
on conflict (id) do nothing;

drop policy if exists "company media is publicly readable" on storage.objects;
create policy "company media is publicly readable" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'company-media');

-- Uploads land under <organization_id>/..., so the folder name is the org.
drop policy if exists "org uploads company media" on storage.objects;
create policy "org uploads company media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'company-media'
    and private.has_org_permission((storage.foldername(name))[1]::uuid, 'branding.manage')
  );

drop policy if exists "org deletes company media" on storage.objects;
create policy "org deletes company media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'company-media'
    and private.has_org_permission((storage.foldername(name))[1]::uuid, 'branding.manage')
  );


-- ── Organization invitations ───────────────────────────────────────────────
create table if not exists public.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role public.org_role not null default 'viewer',
  invited_by uuid references public.profiles(id) on delete set null,
  -- Random, single-use, and never guessable from the row's id.
  token uuid not null default gen_random_uuid() unique,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);
create index if not exists organization_invites_org_idx
  on public.organization_invites(organization_id, created_at desc);
-- One live invite per address per org.
create unique index if not exists organization_invites_pending_idx
  on public.organization_invites(organization_id, lower(email))
  where accepted_at is null;

grant select, insert, delete on public.organization_invites to authenticated;
alter table public.organization_invites enable row level security;

drop policy if exists "admins read invites" on public.organization_invites;
create policy "admins read invites" on public.organization_invites
  for select to authenticated
  using (private.has_org_permission(organization_id, 'org.manage_members'));

drop policy if exists "admins send invites" on public.organization_invites;
create policy "admins send invites" on public.organization_invites
  for insert to authenticated
  with check (
    private.has_org_permission(organization_id, 'org.manage_members')
    -- Only an owner may mint another owner.
    and (role <> 'owner' or private.org_role_of(organization_id) = 'owner')
  );

drop policy if exists "admins revoke invites" on public.organization_invites;
create policy "admins revoke invites" on public.organization_invites
  for delete to authenticated
  using (private.has_org_permission(organization_id, 'org.manage_members'));

/**
 * Redeem an invitation. Runs as definer because the invitee is by definition
 * not yet a member and so cannot read the invite row through RLS.
 * The token is the credential; it is single-use and expires.
 */
create or replace function public.accept_organization_invite(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_invite public.organization_invites;
  v_email  text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_invite from public.organization_invites
  where token = p_token for update;

  if not found then
    raise exception 'invitation not found' using errcode = 'no_data_found';
  end if;
  if v_invite.accepted_at is not null then
    raise exception 'invitation already used' using errcode = 'check_violation';
  end if;
  if v_invite.expires_at <= now() then
    raise exception 'invitation expired' using errcode = 'check_violation';
  end if;

  -- The invite is addressed to an email; only that account may redeem it.
  select lower(email) into v_email from auth.users where id = v_uid;
  if v_email is distinct from lower(v_invite.email) then
    raise exception 'invitation was sent to a different email address'
      using errcode = '42501';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_invite.organization_id, v_uid, v_invite.role)
  on conflict (organization_id, user_id) do update set role = excluded.role;

  update public.organization_invites
     set accepted_at = now(), accepted_by = v_uid
   where id = v_invite.id;

  return v_invite.organization_id;
end;
$$;
revoke execute on function public.accept_organization_invite(uuid) from public, anon;
grant execute on function public.accept_organization_invite(uuid) to authenticated;
