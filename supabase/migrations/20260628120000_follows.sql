-- Social follow graph + a public profile read path.
--
-- Profiles are otherwise locked down by RLS (own row, employer↔applicant,
-- message participants). Following anyone and viewing their card needs a safe,
-- read-only path that exposes only public fields — done via a SECURITY DEFINER
-- function rather than broadening row RLS (which would also leak email, etc.).

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows(following_id, created_at desc);
create index if not exists follows_follower_idx on public.follows(follower_id, created_at desc);

grant select, insert, delete on public.follows to authenticated;
alter table public.follows enable row level security;

-- Counts are public; you may only create/remove your OWN follow edges.
drop policy if exists "read follows" on public.follows;
create policy "read follows" on public.follows
  for select to authenticated using (true);
drop policy if exists "follow as self" on public.follows;
create policy "follow as self" on public.follows
  for insert to authenticated with check (follower_id = auth.uid());
drop policy if exists "unfollow as self" on public.follows;
create policy "unfollow as self" on public.follows
  for delete to authenticated using (follower_id = auth.uid());

-- Public profile card: only safe fields (never email), plus follow counts and
-- whether the caller follows this user. One round trip for the profile screen.
create or replace function public.public_profile(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'role', p.role,
    'headline', sp.headline,
    'bio', sp.bio,
    'location', sp.location,
    'company_name', ep.company_name,
    'industry', ep.industry,
    'follower_count', (select count(*) from public.follows f where f.following_id = p.id),
    'following_count', (select count(*) from public.follows f where f.follower_id = p.id),
    'is_following', exists (
      select 1 from public.follows f
      where f.follower_id = auth.uid() and f.following_id = p.id
    ),
    'is_self', p.id = auth.uid(),
    'skills', coalesce((
      select jsonb_agg(s.name order by s.name)
      from public.job_seeker_skills jss
      join public.skills s on s.id = jss.skill_id
      where jss.profile_id = p.id
    ), '[]'::jsonb),
    'experience', coalesce((
      select jsonb_agg(jsonb_build_object(
        'title', w.title, 'company', w.company,
        'start_date', w.start_date, 'end_date', w.end_date, 'is_current', w.is_current
      ) order by w.start_date desc)
      from public.work_experience w
      where w.profile_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  left join public.job_seeker_profiles sp on sp.profile_id = p.id
  left join public.employer_profiles ep on ep.profile_id = p.id
  where p.id = p_user;
$$;
grant execute on function public.public_profile(uuid) to authenticated;

-- Follower / following lists (safe profile cards), past row RLS. p_following =
-- true lists who p_user follows; false lists p_user's followers.
create or replace function public.follow_list(p_user uuid, p_following boolean)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pr.id, 'full_name', pr.full_name, 'avatar_url', pr.avatar_url,
    'role', pr.role, 'headline', sp.headline
  ) order by f.created_at desc), '[]'::jsonb)
  from public.follows f
  join public.profiles pr
    on pr.id = case when p_following then f.following_id else f.follower_id end
  left join public.job_seeker_profiles sp on sp.profile_id = pr.id
  where case when p_following then f.follower_id else f.following_id end = p_user;
$$;
grant execute on function public.follow_list(uuid, boolean) to authenticated;
