-- Demo accounts are their own world (2026-12-01).
--
-- The App Store / Play reviewer accounts in DEMO-ACCOUNTS.md (Rasm Studio, a
-- made-up Dubai design agency, and its made-up candidates) are real accounts,
-- not `is_test_data` rows, so the test-data purge leaves them alone. But that
-- also made them ordinary content: Rasm Studio's jobs were live on the public
-- site and in every job seeker's feed, and a real job seeker applied to one on
-- 2026-10-20 and got the automatic AI reply. Real employers could likewise find
-- and invite the made-up candidates.
--
-- The rule, in one place (private.demo_visible): demo content is visible only
-- to demo accounts. Demo accounts still see real content, so a reviewer finds a
-- lively app. Real users never see demo jobs, demo candidates or demo profiles,
-- signed in or out. A job a real user already applied to stays readable to
-- them, so their application history does not break.

-- ── The flag ────────────────────────────────────────────────────────────────
alter table public.profiles
  add column if not exists is_demo boolean not null default false;

comment on column public.profiles.is_demo is
  'App-review demo account (DEMO-ACCOUNTS.md). Its jobs, profile and candidacy are visible only to other demo accounts. Set by the service role only.';

-- Only the server may set it: a user flagging themselves would hide them from
-- every real employer; flagging someone else is not possible through RLS anyway.
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('service_role', 'postgres') then
    new.role := old.role;
    new.status := old.status;
    new.is_demo := old.is_demo;
  end if;
  return new;
end;
$$;

-- ── The rule ────────────────────────────────────────────────────────────────
-- Security definer so RLS policies on profiles can call it without recursing.
create or replace function private.is_demo(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_demo from public.profiles p where p.id = p_user), false);
$$;

-- May `p_viewer` see content owned by `p_owner`? Yes unless the owner is a demo
-- account and the viewer is not. A null viewer (signed out) is not a demo account.
create or replace function private.demo_visible(p_owner uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.is_demo(p_owner) or private.is_demo(p_viewer);
$$;

-- Has `p_viewer` applied to `p_job`? Definer, because the jobs policy cannot
-- read applications directly: the applications policy reads jobs, and the two
-- would recurse.
create or replace function private.has_applied(p_job uuid, p_viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.applications a
    where a.job_id = p_job and a.seeker_id = p_viewer
  );
$$;

revoke all on function private.has_applied(uuid, uuid) from public, anon;
grant execute on function private.has_applied(uuid, uuid) to authenticated, service_role;
revoke all on function private.is_demo(uuid) from public, anon;
revoke all on function private.demo_visible(uuid, uuid) from public, anon;
grant execute on function private.is_demo(uuid) to authenticated, service_role;
grant execute on function private.demo_visible(uuid, uuid) to authenticated, service_role;

-- ── Job seekers browsing jobs ───────────────────────────────────────────────
drop policy if exists "consolidated select access" on public.jobs;
create policy "consolidated select access" on public.jobs
  for select to authenticated
  using (
    (employer_id = (select auth.uid()))
    or (
      status = 'active'::public.job_status
      and hidden_by_admin = false
      and (
        private.demo_visible(employer_id, (select auth.uid()))
        or private.has_applied(id, (select auth.uid()))
      )
    )
  );

-- ── Employers searching candidates ──────────────────────────────────────────
-- search_candidates / search_candidates_count are security invoker, so they
-- inherit these. The applicant and own-row branches are unchanged.
drop policy if exists "consolidated select access" on public.job_seeker_profiles;
create policy "consolidated select access" on public.job_seeker_profiles
  for select to authenticated
  using (
    exists (
      select 1 from public.applications a
      join public.jobs j on a.job_id = j.id
      where a.seeker_id = job_seeker_profiles.profile_id
        and j.employer_id = (select auth.uid())
    )
    or (public.is_employer() and private.demo_visible(profile_id, (select auth.uid())))
    or ((select auth.uid()) = profile_id)
  );

drop policy if exists "consolidated select access" on public.profiles;
create policy "consolidated select access" on public.profiles
  for select to authenticated
  using (
    (
      role = 'job_seeker'::public.user_role
      and exists (
        select 1 from public.applications a
        join public.jobs j on a.job_id = j.id
        where a.seeker_id = profiles.id and j.employer_id = (select auth.uid())
      )
    )
    or (
      role = 'job_seeker'::public.user_role
      and public.is_employer()
      and private.demo_visible(id, (select auth.uid()))
    )
    or exists (
      select 1 from public.message_threads mt
      where (mt.participant_a_id = (select auth.uid()) or mt.participant_b_id = (select auth.uid()))
        and (mt.participant_a_id = profiles.id or mt.participant_b_id = profiles.id)
    )
    or ((select auth.uid()) = id)
  );

-- ── AI matching (security definer: RLS does not apply, so the rule is explicit)
-- The viewer is the user being matched for, not the caller (the weekly digest
-- runs as the service role).
create or replace function public.ai_match_jobs_for_seeker(p_seeker uuid, p_limit integer default 5)
returns table(job_id uuid, title text, company_name text, similarity real)
language sql
stable security definer
set search_path to 'public', 'extensions'
as $function$
  select j.id, j.title, ep.company_name,
         (1 - (j.embedding <=> s.intent_embedding))::real as similarity
  from public.job_seeker_profiles s
  join public.jobs j
    on j.status = 'active' and j.embedding is not null
  left join public.employer_profiles ep on ep.profile_id = j.employer_id
  where s.profile_id = p_seeker
    and s.intent_embedding is not null
    and private.demo_visible(j.employer_id, p_seeker)
    and not exists (
      select 1 from public.applications a
      where a.job_id = j.id and a.seeker_id = p_seeker
    )
  order by j.embedding <=> s.intent_embedding
  limit greatest(p_limit, 1);
$function$;

create or replace function public.ai_match_candidates_for_employer(p_employer uuid, p_limit integer default 5)
returns table(seeker_id uuid, full_name text, headline text, similarity real)
language plpgsql
stable security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_embedding extensions.vector;
  v_words text[];
  v_total int;
  v_pool int;
  v_need int;
  v_stop constant text[] := array[
    'employer','employers','hiring','hire','hires','candidate','candidates',
    'applicant','applicants','looking','seeking','seek','wants','want','need',
    'needs','needed','role','roles','position','positions','vacancy','vacancies',
    'specified','specify','requirement','requirements','qualification',
    'qualifications','experience','experienced','years','team','teams','company',
    'companies','business','someone','person','people','professional',
    'professionals','strong','good','great','excellent','ideal','suitable',
    'preferred','required','must','with','that','this','have','been','their',
    'they','from','will','about','which','other','than','also','more','most',
    'work','working','join','joining'
  ];
begin
  select e.intent_embedding into v_embedding
  from public.employer_profiles e
  where e.profile_id = p_employer;

  v_need := least(greatest(p_limit, 1), 3);

  if v_embedding is not null then
    select count(*) into v_pool
    from public.job_seeker_profiles s
    where s.ai_match_enabled and s.intent_embedding is not null
      and private.demo_visible(s.profile_id, p_employer);

    if v_pool >= v_need then
      return query
        select s.profile_id, p.full_name, s.headline,
               (1 - (s.intent_embedding <=> v_embedding))::real
        from public.job_seeker_profiles s
        join public.profiles p on p.id = s.profile_id
        where s.ai_match_enabled and s.intent_embedding is not null
          and private.demo_visible(s.profile_id, p_employer)
        order by s.intent_embedding <=> v_embedding
        limit greatest(p_limit, 1);
      if found then return; end if;
    end if;
  end if;

  select array_agg(distinct word) into v_words
  from (
    select lower(regexp_replace(token, '[^A-Za-z0-9]', '', 'g')) as word
    from public.employer_profiles e,
         unnest(
           coalesce(array(select jsonb_array_elements_text(e.intent_parsed -> 'skills')), array[]::text[])
           || coalesce(array(select jsonb_array_elements_text(e.intent_parsed -> 'categories')), array[]::text[])
           || regexp_split_to_array(coalesce(e.intent_parsed ->> 'summary', e.intent_text, ''), '\s+')
         ) as token
    where e.profile_id = p_employer
  ) tokens
  where length(word) > 3 and word <> all(v_stop);

  v_total := coalesce(cardinality(v_words), 0);

  if v_total >= 2 then
    return query
      select s.profile_id, p.full_name, s.headline,
             least(0.97, greatest(0.05,
               0.25
               + 0.55 * (m.hits::real / v_total::real)
               + 0.12 * (coalesce(s.completeness_pct, 0)::real / 100.0)
               + 0.08 * r.recency
             ))::real
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      cross join lateral (
        select to_tsvector('simple', concat_ws(' ',
          s.headline, s.bio, s.location, s.field_of_study,
          (select string_agg(sk.name, ' ')
             from public.job_seeker_skills jss
             join public.skills sk on sk.id = jss.skill_id
            where jss.profile_id = s.profile_id))) as vec
      ) doc
      cross join lateral (
        select count(*)::int as hits from unnest(doc.vec) lx where lx.lexeme = any(v_words)
      ) m
      cross join lateral (
        select greatest(0.0, 1.0 - least(
          extract(epoch from (now() - coalesce(p.last_active_at, now() - interval '90 days'))) / 86400.0,
          90.0) / 90.0)::real as recency
      ) r
      where m.hits > 0
        and private.demo_visible(s.profile_id, p_employer)
      order by m.hits desc, s.completeness_pct desc nulls last, p.last_active_at desc nulls last
      limit greatest(p_limit, 1);
    if found then return; end if;
  end if;

  return query
    select d.profile_id, d.full_name, d.headline, d.sim
    from (
      select distinct on (coalesce(s.field_of_study, s.headline, '—'))
             s.profile_id, p.full_name, s.headline,
             (0.10
              + 0.13 * (coalesce(s.completeness_pct, 0)::real / 100.0)
              + 0.12 * greatest(0.0, 1.0 - least(
                  extract(epoch from (now() - coalesce(p.last_active_at, now() - interval '90 days'))) / 86400.0,
                  90.0) / 90.0)::real
             )::real as sim
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      where s.headline is not null
        and private.demo_visible(s.profile_id, p_employer)
      order by coalesce(s.field_of_study, s.headline, '—'),
               s.completeness_pct desc nulls last,
               p.last_active_at desc nulls last
    ) d
    order by d.sim desc
    limit greatest(p_limit, 1);
end;
$function$;

-- ── The public website (signed out: never demo) ─────────────────────────────
create or replace function private.public_board_rows()
returns table (job public.jobs, company public.employer_profiles)
language sql
stable
set search_path = public
as $$
  select j, ep
  from public.jobs j
  join public.employer_profiles ep on ep.profile_id = j.employer_id
  join public.profiles p on p.id = j.employer_id
  where j.status = 'active'
    and j.hidden_by_admin = false
    and j.is_test_data = false
    and j.application_deadline >= current_date
    and p.status = 'active'
    and p.is_test_data = false
    and p.is_demo = false;
$$;

create or replace function public.public_career_page(p_slug text)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'company', jsonb_build_object(
      'name', ep.company_name,
      'logo_url', ep.logo_url,
      'cover_image_url', ep.cover_image_url,
      'industry', ep.industry,
      'hq_location', ep.hq_location,
      'size', ep.size,
      'website', ep.website,
      'description', ep.description,
      'career_page_headline', ep.career_page_headline,
      'career_page_intro', ep.career_page_intro,
      'career_page_slug', ep.career_page_slug
    ),
    'jobs', coalesce((
      select jsonb_agg(private.public_job_card(r.job, r.company)
                       order by (r.job).is_featured desc, (r.job).created_at desc)
      from private.public_board_rows() r
      where (r.job).employer_id = ep.profile_id
    ), '[]'::jsonb),
    'stories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'body', m.body, 'image_url', m.image_url,
        'video_url', m.video_url, 'author_name', m.author_name, 'author_role', m.author_role
      ) order by m.position, m.created_at)
      from public.company_media m
      where m.organization_id = ep.profile_id and m.is_published and m.kind = 'story'
    ), '[]'::jsonb),
    'videos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title, 'body', m.body, 'image_url', m.image_url,
        'video_url', m.video_url, 'author_name', m.author_name, 'author_role', m.author_role
      ) order by m.position, m.created_at)
      from public.company_media m
      where m.organization_id = ep.profile_id and m.is_published and m.kind = 'video'
    ), '[]'::jsonb)
  )
  from public.employer_profiles ep
  join public.profiles p on p.id = ep.profile_id
  where ep.career_page_slug = p_slug
    and ep.career_page_enabled
    and p.status = 'active'
    and p.is_test_data = false
    and p.is_demo = false;
$function$;

create or replace function public.public_profile(p_user uuid)
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'role', p.role,
    'headline', sp.headline, 'bio', sp.bio, 'location', sp.location,
    'company_name', ep.company_name, 'industry', ep.industry,
    'follower_count', (select count(*) from public.follows f where f.following_id = p.id),
    'following_count', (select count(*) from public.follows f where f.follower_id = p.id),
    'is_following', exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = p.id),
    'is_self', p.id = auth.uid(),
    'skills', coalesce((select jsonb_agg(s.name order by s.name) from public.job_seeker_skills jss join public.skills s on s.id = jss.skill_id where jss.profile_id = p.id), '[]'::jsonb),
    'experience', coalesce((select jsonb_agg(jsonb_build_object('title', w.title, 'company', w.company, 'start_date', w.start_date, 'end_date', w.end_date, 'is_current', w.is_current) order by w.start_date desc) from public.work_experience w where w.profile_id = p.id), '[]'::jsonb)
  )
  from public.profiles p
  left join public.job_seeker_profiles sp on sp.profile_id = p.id
  left join public.employer_profiles ep on ep.profile_id = p.id
  where p.id = p_user
    and (p.id = auth.uid() or private.demo_visible(p.id, auth.uid()));
$function$;

-- ── Flag the reviewer accounts ──────────────────────────────────────────────
-- Exactly the nine in DEMO-ACCOUNTS.md: employer, designer, admin and the six
-- supporting candidates. Local and CI databases have none, so this is a no-op
-- there.
update public.profiles p
set is_demo = true
from auth.users u
where u.id = p.id
  and u.email in (
    'employer.demo@talentsouq.it.com', 'designer.demo@talentsouq.it.com',
    'admin.demo@talentsouq.it.com', 'nour.demo@talentsouq.it.com',
    'yousef.demo@talentsouq.it.com', 'maryam.demo@talentsouq.it.com',
    'tariq.demo@talentsouq.it.com', 'hind.demo@talentsouq.it.com',
    'daniel.demo@talentsouq.it.com'
  );
