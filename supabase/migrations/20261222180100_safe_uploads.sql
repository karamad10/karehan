-- B4 · Safe file uploads (pre-launch register K056, K117, K118).
--
-- 1. The four public picture buckets had no limits at all: any file, any size.
--    Now pictures only (JPEG, PNG, WebP, GIF), 10 MB at most, like CVs.
-- 2. Every new or replaced file in a checked bucket is sent to the
--    check-upload Edge Function, which reads the actual bytes
--    (_shared/file-check.ts): wrong type, macros, scripts, embedded programs
--    or a password are refused, the file is removed and its owner is told why.
--    An optional virus scanner plugs in there later (SCANNER_URL).
-- 3. upload_checks keeps one verdict per file version. Functions that read
--    CVs (cv-access, cv-import, cv-match) only use a file with a "clean"
--    verdict for its current version, checking it on the spot if needed.

update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id in ('avatars', 'company-logos', 'company-media', 'post-images');

create table public.upload_checks (
  bucket text not null,
  name text not null,
  version text not null default '',
  owner_id uuid,
  verdict text not null check (verdict in ('clean', 'rejected')),
  reason text,
  detail text,
  checked_at timestamptz not null default now(),
  primary key (bucket, name, version)
);
create index upload_checks_owner on public.upload_checks (owner_id, checked_at desc);
alter table public.upload_checks enable row level security;
revoke all on public.upload_checks from anon, authenticated;
grant select, insert, update on public.upload_checks to service_role;
-- People may see the verdicts on their own files (the app can say why a file went).
grant select on public.upload_checks to authenticated;
create policy "own upload checks" on public.upload_checks for select to authenticated using (owner_id = (select auth.uid()));
comment on table public.upload_checks is 'B4: result of the strict file check (and later the virus scan) per stored file version.';

-- The verdict for the file as it is stored now (null verdict = not checked yet).
create or replace function public.upload_verdict(p_bucket text, p_name text)
returns table (present boolean, version text, owner_id uuid, verdict text, reason text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id is not null,
         coalesce(o.version, ''),
         coalesce(o.owner_id::uuid, o.owner),
         c.verdict,
         c.reason
  from (select 1) one
  left join storage.objects o on o.bucket_id = p_bucket and o.name = p_name
  left join public.upload_checks c
    on c.bucket = p_bucket and c.name = p_name and c.version = coalesce(o.version, '');
$$;

-- Saves a verdict; a refusal also tells the file's owner why (push + inbox).
create or replace function public.record_upload_check(
  p_bucket text, p_name text, p_version text, p_owner uuid,
  p_verdict text, p_reason text, p_detail text, p_message text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.upload_checks (bucket, name, version, owner_id, verdict, reason, detail)
  values (p_bucket, p_name, coalesce(p_version, ''), p_owner, p_verdict, p_reason, left(p_detail, 500))
  on conflict (bucket, name, version) do update
    set verdict = excluded.verdict, reason = excluded.reason, detail = excluded.detail, checked_at = now();
  if p_verdict = 'rejected' and p_owner is not null then
    insert into public.notifications (user_id, type, title, body, data)
    values (p_owner, 'upload_rejected',
            case when p_bucket = 'cvs' then 'Your CV was not saved' else 'Your picture was not saved' end,
            coalesce(p_message, 'This file can''t be uploaded. Please try a different file.'),
            jsonb_build_object('bucket', p_bucket, 'reason', p_reason));
  end if;
end;
$$;

revoke all on function public.upload_verdict(text, text) from public, anon, authenticated;
revoke all on function public.record_upload_check(text, text, text, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.upload_verdict(text, text) to service_role;
grant execute on function public.record_upload_check(text, text, text, uuid, text, text, text, text) to service_role;

-- New or replaced files go to check-upload. The URL defaults to the one next
-- to send-push, so no new setting is needed; app.check_upload_url overrides.
create or replace function private.request_upload_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fn_url text := coalesce(public.app_setting('app.check_upload_url'),
                          replace(public.app_setting('app.send_push_url'), '/send-push', '/check-upload'));
  fn_key text := public.app_setting('app.send_push_key');
begin
  if fn_url is null or fn_key is null then
    return new;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || fn_key),
    body := jsonb_build_object('bucket', new.bucket_id, 'name', new.name)
  );
  return new;
end;
$$;

create trigger check_new_upload
  after insert or update of version on storage.objects
  for each row
  when (new.bucket_id in ('cvs', 'avatars', 'company-logos', 'company-media', 'post-images'))
  execute function private.request_upload_check();
