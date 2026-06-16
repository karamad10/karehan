insert into storage.buckets (id, name, public) values
  ('post-images', 'post-images', true)
on conflict (id) do nothing;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_role public.user_role not null,
  author_name text,
  author_avatar_url text,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  image_url text,
  image_layout text not null default 'cropped' check (image_layout in ('cropped', 'large')),
  is_highlighted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index posts_feed_idx on public.posts(is_highlighted desc, created_at desc);
create index posts_author_idx on public.posts(author_id, created_at desc);

create or replace function public.set_post_author_snapshot()
returns trigger language plpgsql as $$
declare
  p public.profiles%rowtype;
begin
  select * into p from public.profiles where id = new.author_id;
  if p.id is null then
    raise exception 'post author profile not found';
  end if;

  new.author_role = p.role;
  new.author_name = p.full_name;
  new.author_avatar_url = p.avatar_url;
  return new;
end;
$$;

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

create trigger posts_set_author_snapshot
  before insert or update on public.posts
  for each row execute function public.set_post_author_snapshot();

alter table public.posts enable row level security;

grant select, insert, update, delete on public.posts to authenticated;

create policy "read posts" on public.posts
  for select to authenticated using (true);

create policy "insert own posts" on public.posts
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      is_highlighted = false
      or exists (
        select 1 from public.subscriptions s
        where s.employer_id = auth.uid()
          and s.status in ('active', 'trialing')
      )
    )
  );

create policy "update own posts" on public.posts
  for update to authenticated
  using (author_id = auth.uid())
  with check (
    author_id = auth.uid()
    and (
      is_highlighted = false
      or exists (
        select 1 from public.subscriptions s
        where s.employer_id = auth.uid()
          and s.status in ('active', 'trialing')
      )
    )
  );

create policy "delete own posts" on public.posts
  for delete to authenticated using (author_id = auth.uid());

create policy "read post images" on storage.objects
  for select using (bucket_id = 'post-images');

create policy "insert own post images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "update own post images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'post-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'post-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "delete own post images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'post-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
