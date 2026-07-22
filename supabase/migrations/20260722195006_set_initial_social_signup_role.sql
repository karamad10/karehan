-- OAuth providers do not carry our app-specific signup role through their
-- redirect. Let a newly-created user apply that choice exactly once, during
-- the first ten minutes of the account's life.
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
  current_role public.user_role;
  account_created_at timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select p.role, u.created_at
    into current_role, account_created_at
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = caller_id
  for update of p;

  if current_role is null then
    raise exception 'Profile not found';
  end if;

  -- Returning the existing value makes callback retries harmless.
  if current_role = requested_role then
    return current_role;
  end if;

  if account_created_at < now() - interval '10 minutes' then
    raise exception 'The initial signup role can no longer be changed';
  end if;

  if current_role <> 'job_seeker' or requested_role <> 'employer' then
    raise exception 'Invalid initial role transition';
  end if;

  -- The profile guard permits privileged changes only from service_role. This
  -- function owns the narrow, audited exception for the initial OAuth choice.
  delete from public.job_seeker_profiles where profile_id = caller_id;
  insert into public.employer_profiles (profile_id)
    values (caller_id)
    on conflict (profile_id) do nothing;
  update public.profiles set role = requested_role where id = caller_id;

  return requested_role;
end;
$$;

-- SECURITY DEFINER functions owned by postgres execute with current_user =
-- postgres. Preserve the guard for API callers while permitting narrow,
-- explicitly granted definer functions such as the one above.
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('service_role', 'postgres') then
    new.role := old.role;
    new.status := old.status;
  end if;
  return new;
end;
$$;

revoke all on function public.set_initial_social_signup_role(public.user_role) from public;
grant execute on function public.set_initial_social_signup_role(public.user_role) to authenticated;
