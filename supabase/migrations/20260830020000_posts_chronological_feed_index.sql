-- The feed now orders strictly by `created_at desc` (see src/posts/usePosts.ts).
--
-- `posts_feed_idx (is_highlighted desc, created_at desc)` cannot serve that
-- order: with is_highlighted as the leading column, a plain created_at sort has
-- to read and sort the whole table. Add the index the query actually uses.
--
-- The old index is kept: `useMyPosts` and any future highlight-scoped query
-- still benefit, and it is small.
create index if not exists posts_created_at_idx
  on public.posts (created_at desc);
