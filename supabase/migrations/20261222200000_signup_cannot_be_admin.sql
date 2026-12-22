-- SECURITY (B10, critical): sign-up copied the role from the request, so anyone
-- with the public key could create an account with role 'admin', set up their
-- own two-factor app and read the admin site.
--
-- Sign-up can now only create a job seeker or an employer. Admins are made by
-- changing an existing account from the server (service role).

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen_role public.user_role;
  chosen_kind text;
begin
  -- Whatever the request says, 'employer' is the only role it can ask for.
  chosen_role := case
    when new.raw_user_meta_data->>'role' = 'employer' then 'employer'
    else 'job_seeker'
  end::public.user_role;
  -- An individual recruiter IS a one-member employer org; only the kind differs.
  chosen_kind := case
    when new.raw_user_meta_data->>'account_kind' = 'individual' then 'individual'
    else 'company'
  end;

  insert into public.profiles (id, role, email, full_name)
  values (
    new.id,
    chosen_role,
    new.email,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data->>'name'), '')
    ), 120)
  );

  if chosen_role = 'employer' then
    insert into public.employer_profiles (profile_id, account_kind)
    values (new.id, chosen_kind);
  else
    insert into public.job_seeker_profiles (profile_id) values (new.id);
  end if;

  return new;
end; $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
