-- Launch clean-up: remove every account and job marked as test data.
--
-- The admin panel's "Test data" page marks accounts (profiles.is_test_data)
-- and then calls this once the team decides to go live. Unlike
-- cleanup_expired_test_data() it ignores expiry dates: everything marked goes.
--   · every job marked is_test_data, and every job of a marked account;
--   · every marked account (auth.users → cascades to the profile, its
--     extensions, applications, messages, notifications and the rest).
-- Admin accounts are never deleted, even if marked.
-- Returns the deleted account ids so the caller can remove their storage files.

create or replace function public.purge_test_data()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_ids uuid[];
  v_jobs int := 0;
  v_users int := 0;
begin
  select coalesce(array_agg(id), array[]::uuid[])
    into v_ids
  from public.profiles
  where is_test_data = true
    and role <> 'admin';

  delete from public.jobs
  where is_test_data = true
     or employer_id = any(v_ids);
  get diagnostics v_jobs = row_count;

  delete from auth.users
  where id = any(v_ids);
  get diagnostics v_users = row_count;

  return jsonb_build_object(
    'deleted_accounts', v_users,
    'deleted_jobs', v_jobs,
    'account_ids', to_jsonb(v_ids)
  );
end;
$$;

revoke execute on function public.purge_test_data() from public, anon, authenticated;
grant execute on function public.purge_test_data() to service_role;
