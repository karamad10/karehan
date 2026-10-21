-- The direct-download Android APK (report RPT-2026-014 §9: no Google Play in
-- Syria), linked from the website's /android page. Public to read, so the link
-- works for anyone. No storage.objects policies: only the service role (the
-- Supabase CLI, run by an admin) can upload or replace files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('downloads', 'downloads', true, 209715200, array['application/vnd.android.package-archive'])
on conflict (id) do nothing;
