alter table public.posts
  add column if not exists image_layout text not null default 'cropped'
  check (image_layout in ('cropped', 'large'));
