-- Public buckets are fetched by object URL and do not need an object-listing
-- policy. Removing this prevents enumeration of every uploaded post image.
drop policy if exists "read post images" on storage.objects;

-- Pin trigger function resolution and keep them off the Data API RPC surface.
alter function public.set_updated_at() set search_path = '';
alter function public.set_post_author_snapshot() set search_path = '';

revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.set_post_author_snapshot() from public, anon, authenticated;
