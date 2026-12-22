-- B10 / K123: deleting an account removed the file's database row but left the
-- file itself (a CV, a photo) on the storage server. Only the Storage API can
-- remove the real file, so a deletion now queues the account's folder and the
-- purge-files function empties it: right away, and again every night in case
-- the first try failed.

create table if not exists private.file_purge_queue (
  user_id uuid primary key,
  requested_at timestamptz not null default now()
);

create or replace function public.invoke_purge_files()
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := coalesce(
    public.app_setting('app.purge_files_url'),
    replace(public.app_setting('app.ai_embed_url'), '/ai-embed-job', '/purge-files')
  );
begin
  if fn_url is null then
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce(public.app_setting('app.ai_embed_key'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end; $$;
revoke execute on function public.invoke_purge_files() from public, anon, authenticated;
grant execute on function public.invoke_purge_files() to service_role;

-- However an account is deleted (the app, an admin, the clean-up), its files go too.
create or replace function private.queue_file_purge()
returns trigger
language plpgsql
security definer
set search_path = '' as $$
begin
  insert into private.file_purge_queue (user_id) values (old.id) on conflict do nothing;
  delete from public.upload_checks where owner_id = old.id or name like old.id::text || '/%';
  perform public.invoke_purge_files();
  return old;
end; $$;
revoke execute on function private.queue_file_purge() from public, anon, authenticated;

drop trigger if exists on_auth_user_deleted_purge_files on auth.users;
create trigger on_auth_user_deleted_purge_files
  after delete on auth.users
  for each row execute function private.queue_file_purge();

-- What is left to remove. Accounts whose folders are empty leave the queue here.
create or replace function public.files_to_purge(p_limit int default 500)
returns table (bucket text, path text)
language plpgsql
security definer
set search_path = '' as $$
begin
  delete from private.file_purge_queue q
   where not exists (
     select 1 from storage.objects o where (storage.foldername(o.name))[1] = q.user_id::text
   );
  return query
    select o.bucket_id::text, o.name::text
      from private.file_purge_queue q
      join storage.objects o on (storage.foldername(o.name))[1] = q.user_id::text
     where not exists (select 1 from auth.users u where u.id = q.user_id)
     limit p_limit;
end; $$;
revoke execute on function public.files_to_purge(int) from public, anon, authenticated;
grant execute on function public.files_to_purge(int) to service_role;

-- The files are left for purge-files; the rest of the account goes at once.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end; $$;

-- "Sara applied to Accountant" kept a candidate's name in the employer's
-- notifications after the application (or the whole account) was gone.
create index if not exists notifications_application_idx
  on public.notifications ((data->>'applicationId')) where data ? 'applicationId';

create or replace function private.drop_application_notifications()
returns trigger
language plpgsql
security definer
set search_path = '' as $$
begin
  delete from public.notifications
   where data ? 'applicationId' and data->>'applicationId' = old.id::text;
  return old;
end; $$;
revoke execute on function private.drop_application_notifications() from public, anon, authenticated;
create trigger applications_drop_notifications
  after delete on public.applications
  for each row execute function private.drop_application_notifications();

do $$
begin
  begin
    perform cron.unschedule('purge-files');
  exception when others then
    null;
  end;
  begin
    perform cron.schedule('purge-files', '57 3 * * *', 'select public.invoke_purge_files();');
  exception when others then
    raise notice 'could not schedule purge-files: %', sqlerrm;
  end;
end $$;
