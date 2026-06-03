create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  chosen_role public.user_role;
begin
  chosen_role := coalesce(
    nullif(new.raw_user_meta_data->>'role', '')::public.user_role,
    'job_seeker'
  );

  insert into public.profiles (id, role, email, full_name)
  values (new.id, chosen_role, new.email, new.raw_user_meta_data->>'full_name');

  if chosen_role = 'employer' then
    insert into public.employer_profiles (profile_id) values (new.id);
  else
    insert into public.job_seeker_profiles (profile_id) values (new.id);
  end if;

  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
