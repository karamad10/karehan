-- `current_role` is a PostgreSQL reserved expression that returns a `name`.
-- Using it as a PL/pgSQL variable made enum comparisons in the OAuth role
-- finalizer fail at runtime. Rename the variable without changing behavior.
create or replace function public.set_initial_social_signup_role(
  requested_role public.user_role
)
returns public.user_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
  profile_role public.user_role;
  account_created_at timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select p.role, u.created_at
    into profile_role, account_created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = caller_id
  for update of p;

  if profile_role is null then
    raise exception 'Profile not found';
  end if;

  if profile_role = requested_role then
    return profile_role;
  end if;

  if account_created_at < now() - interval '10 minutes' then
    raise exception 'The initial signup role can no longer be changed';
  end if;

  if profile_role <> 'job_seeker' or requested_role <> 'employer' then
    raise exception 'Invalid initial role transition';
  end if;

  delete from public.job_seeker_profiles where profile_id = caller_id;
  insert into public.employer_profiles (profile_id)
    values (caller_id)
    on conflict (profile_id) do nothing;
  update public.profiles set role = requested_role where id = caller_id;

  return requested_role;
end;
$$;

revoke execute on function public.set_initial_social_signup_role(public.user_role)
  from public, anon;
grant execute on function public.set_initial_social_signup_role(public.user_role)
  to authenticated;
