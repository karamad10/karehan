-- Beta testers (admin → Testers), 2026-12-04.
--
-- Google Play only says how many closed testers opted in, never who. The admin
-- keeps the tester emails here and the page shows, for each one, whether a
-- TalentSouq account with that email exists and when it was last used.
-- Admin-only: no RLS policies, read and written with the service role.

create table if not exists public.beta_testers (
  email text primary key check (email = lower(btrim(email)) and position('@' in email) > 1),
  store text not null default 'play' check (store in ('play', 'testflight', 'both')),
  note text,
  added_at timestamptz not null default now()
);

alter table public.beta_testers enable row level security;
revoke all on public.beta_testers from anon, authenticated;

-- One row per tester, joined to their account (if any) by email.
create or replace function public.admin_beta_testers()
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
  devices text[]
)
language sql
stable
security definer
set search_path = public, auth
as $$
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
    coalesce(
      (select array_agg(distinct t.platform order by t.platform)
         from public.push_tokens t
        where t.user_id = u.id and t.platform is not null),
      '{}'
    )
  from public.beta_testers b
  left join auth.users u on lower(u.email) = b.email
  left join public.profiles p on p.id = u.id
  order by u.last_sign_in_at desc nulls last, b.email;
$$;

revoke execute on function public.admin_beta_testers() from public, anon, authenticated;
grant execute on function public.admin_beta_testers() to service_role;
