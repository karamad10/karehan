insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('company-logos', 'company-logos', true),
  ('cvs', 'cvs', false)
on conflict (id) do nothing;

-- Owners manage their own files; path convention: "{user_id}/{filename}"
create policy "own avatars" on storage.objects
  for all using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "own logos" on storage.objects
  for all using (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'company-logos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "own cvs" on storage.objects
  for all using (bucket_id = 'cvs' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'cvs' and auth.uid()::text = (storage.foldername(name))[1]);
