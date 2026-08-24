-- Post improvements (audit #16): raise the body limit to 5000, and support
-- multiple images per post via a post_images table (was a single image_url).

-- 16a: bump the body length cap 2000 -> 5000.
alter table public.posts drop constraint if exists posts_body_check;
alter table public.posts
  add constraint posts_body_check check (char_length(trim(body)) between 1 and 5000);

-- 16d: gallery table. Ordered by `position`; up to 5 enforced app-side + a guard
-- trigger below.
create table if not exists public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  url text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists post_images_post_idx on public.post_images(post_id, position);

alter table public.post_images enable row level security;
grant select, insert, update, delete on public.post_images to authenticated;

-- Posts are public to read; write only when you own the parent post.
create policy "read post_images" on public.post_images
  for select to authenticated using (true);
create policy "write own post_images" on public.post_images
  for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()))
  with check (exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

-- Cap at 5 images per post, server-side.
create or replace function public.enforce_post_image_limit()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if (select count(*) from public.post_images where post_id = new.post_id) >= 5 then
    raise exception 'a post can have at most 5 images';
  end if;
  return new;
end; $$;
create trigger post_image_limit
  before insert on public.post_images
  for each row execute function public.enforce_post_image_limit();

-- Backfill: move existing single images into the gallery (position 0). The
-- legacy posts.image_url/image_layout columns stay for backward compatibility.
insert into public.post_images (post_id, url, position)
select id, image_url, 0 from public.posts where image_url is not null;
