-- Languages (with proficiency) and certifications for seeker profiles.
-- Mirrors the skills / job_seeker_skills pattern (20260603172904_skills.sql) plus
-- the "employers browse" link policy (20260624150100_job_invites.sql).

-- Reference tables ---------------------------------------------------------
create table public.languages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_normalized text not null unique
);

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_normalized text not null unique,
  is_custom boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Join tables --------------------------------------------------------------
create table public.job_seeker_languages (
  profile_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  language_id uuid not null references public.languages(id) on delete cascade,
  level public.language_level not null default 'conversational',
  primary key (profile_id, language_id)
);

create table public.job_seeker_certifications (
  profile_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  certification_id uuid not null references public.certifications(id) on delete cascade,
  primary key (profile_id, certification_id)
);

create index job_seeker_languages_language_idx on public.job_seeker_languages(language_id);
create index job_seeker_certifications_certification_idx on public.job_seeker_certifications(certification_id);

-- RLS ----------------------------------------------------------------------
alter table public.languages enable row level security;
alter table public.certifications enable row level security;
alter table public.job_seeker_languages enable row level security;
alter table public.job_seeker_certifications enable row level security;

create policy "read languages" on public.languages
  for select to authenticated using (true);

create policy "read predefined or own certifications" on public.certifications
  for select using (is_custom = false or created_by = auth.uid());
create policy "insert own custom certification" on public.certifications
  for insert with check (is_custom = true and created_by = auth.uid());

-- Owner may manage their own links; employers may read any seeker's links
-- (mirrors job_seeker_skills owner + browse policies).
create policy "own seeker languages" on public.job_seeker_languages
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "employers browse seeker languages" on public.job_seeker_languages
  for select to authenticated using (public.is_employer());

create policy "own seeker certifications" on public.job_seeker_certifications
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "employers browse seeker certifications" on public.job_seeker_certifications
  for select to authenticated using (public.is_employer());

-- Custom certification names linked to any seeker (predefined certs are already public).
create policy "employers read seeker certification names" on public.certifications
  for select to authenticated using (
    public.is_employer()
    and exists (select 1 from public.job_seeker_certifications jsc where jsc.certification_id = certifications.id));

-- Server-side dedupe + link for certifications (mirrors add_or_link_skill).
create or replace function public.add_or_link_certification(p_name text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  norm text := lower(trim(p_name));
  cid uuid;
begin
  if norm = '' then raise exception 'empty certification name'; end if;
  select id into cid from public.certifications where name_normalized = norm limit 1;
  if cid is null then
    insert into public.certifications (name, name_normalized, is_custom, created_by)
    values (trim(p_name), norm, true, auth.uid())
    returning id into cid;
  end if;
  insert into public.job_seeker_certifications (profile_id, certification_id)
  values (auth.uid(), cid)
  on conflict (profile_id, certification_id) do nothing;
  return cid;
end; $$;
revoke all on function public.add_or_link_certification(text) from public;
grant execute on function public.add_or_link_certification(text) to authenticated;

-- Allow reading predefined, own custom, OR any certification the user has linked.
drop policy "read predefined or own certifications" on public.certifications;
create policy "read predefined, own, or linked certifications" on public.certifications
  for select using (
    is_custom = false
    or created_by = auth.uid()
    or exists (select 1 from public.job_seeker_certifications jsc where jsc.certification_id = id and jsc.profile_id = auth.uid())
  );

-- Seed common languages.
insert into public.languages (name, name_normalized) values
  ('Arabic','arabic'),('English','english'),('French','french'),('Hindi','hindi'),
  ('Urdu','urdu'),('Tagalog','tagalog'),('Bengali','bengali'),('Malayalam','malayalam'),
  ('Tamil','tamil'),('Spanish','spanish'),('German','german'),('Chinese','chinese'),
  ('Russian','russian'),('Turkish','turkish'),('Persian','persian')
on conflict (name_normalized) do nothing;
