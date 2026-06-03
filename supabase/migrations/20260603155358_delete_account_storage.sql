-- Redefine delete_own_account() to remove storage objects before deleting the auth user.
-- The original function only deleted from auth.users (cascading to profiles/extensions)
-- but left storage.objects orphaned — no FK links storage to auth.users.
--
-- We cover both ownership mechanisms Supabase uses:
--   1. owner column  — set by the storage API on upload
--   2. path prefix   — storage RLS policies use {user_id}/... conventions
--
-- security definer is required so the function can:
--   a) delete from auth.users as the calling authenticated user
--   b) set storage.allow_delete_query = 'true' to bypass the storage protect_delete
--      trigger (which guards against accidental direct-SQL deletes; we are intentional).
--
-- The existing grant to authenticated is preserved by create or replace.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  -- Allow direct SQL deletion from storage.objects within this transaction.
  -- The storage.protect_delete trigger checks this setting; setting it to 'true'
  -- signals we are intentionally cleaning up — not making an accidental orphan.
  perform set_config('storage.allow_delete_query', 'true', true);

  -- Remove storage objects owned by this user (by owner column or path prefix)
  delete from storage.objects
    where owner = uid
       or (storage.foldername(name))[1] = uid::text;

  -- Delete the auth user; cascades to public.profiles and extension tables
  delete from auth.users where id = uid;
end;
$$;

-- No need to re-grant: create or replace preserves existing privileges.
-- Re-stating the grant is harmless and documents intent clearly.
revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
