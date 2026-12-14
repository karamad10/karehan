-- Admin → Testers: "Last used" was auth.users.last_sign_in_at, which only moves
-- on a full sign-in. The app stays signed in and silently refreshes its session
-- each time it is opened, so testers who open it daily showed "10 days ago".
--
-- last_seen_at = the latest session refresh from the app (or the website), or
-- the last sign-in if later. Sessions from our own server scripts (user agent
-- "node") are left out so tooling never counts as a person using the app.
-- devices now also reads the session user agents, not only push tokens, so it
-- fills in for people who never allowed notifications.

drop function if exists public.admin_beta_testers();

create function public.admin_beta_testers()
returns table (
  email text,
  store text,
  note text,
  added_at timestamptz,
  user_id uuid,
  full_name text,
  role text,
  email_confirmed boolean,
  signed_up_at timestamptz,
  last_sign_in_at timestamptz,
  last_seen_at timestamptz,
  devices text[]
)
language sql
stable
security definer
set search_path = public, auth
as $$
  with app_sessions as (
    select
      s.user_id,
      greatest(s.refreshed_at, s.updated_at, s.created_at) as seen_at,
      case
        when s.user_agent ilike 'okhttp%' then 'android'
        when s.user_agent ilike '%CFNetwork%' or s.user_agent ilike '%Darwin%' then 'ios'
        when s.user_agent ilike 'Mozilla%' then 'web'
      end as platform
    from auth.sessions s
    where coalesce(s.user_agent, '') not ilike 'node%'
  )
  select
    b.email,
    b.store,
    b.note,
    b.added_at,
    u.id,
    p.full_name,
    p.role::text,
    u.email_confirmed_at is not null,
    u.created_at,
    u.last_sign_in_at,
    greatest(
      u.last_sign_in_at,
      (select max(a.seen_at) from app_sessions a where a.user_id = u.id)
    ),
    coalesce(
      (select array_agg(distinct d.platform order by d.platform)
         from (
           select t.platform from public.push_tokens t where t.user_id = u.id and t.platform is not null
           union
           select a.platform from app_sessions a where a.user_id = u.id and a.platform is not null
         ) d),
      '{}'
    )
  from public.beta_testers b
  left join auth.users u on lower(u.email) = b.email
  left join public.profiles p on p.id = u.id
  order by 11 desc nulls last, b.email;
$$;

revoke execute on function public.admin_beta_testers() from public, anon, authenticated;
grant execute on function public.admin_beta_testers() to service_role;
