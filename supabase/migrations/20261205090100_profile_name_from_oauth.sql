-- Google puts the person's name in `name`, Apple's native sign-in in
-- `full_name`; handle_new_user only read `full_name`, so most Google sign-ups
-- arrived with no name and their profile header read "Your profile". Read both,
-- and recover the names already sitting in auth metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  chosen_role public.user_role;
  chosen_kind text;
begin
  chosen_role := coalesce(
    nullif(new.raw_user_meta_data->>'role', '')::public.user_role,
    'job_seeker'
  );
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

update public.profiles p
set full_name = left(coalesce(
      nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'name'), '')
    ), 120)
from auth.users u
where u.id = p.id
  and coalesce(btrim(p.full_name), '') = ''
  and coalesce(
      nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'name'), '')
    ) is not null;
