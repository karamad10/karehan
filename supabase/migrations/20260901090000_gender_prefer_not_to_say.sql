-- Add "prefer not to say" to the gender enum (bug list item 12). Postgres
-- enums only support appending a value, not inserting mid-list — safe, since
-- nothing depends on ordinal position.
alter type public.gender add value if not exists 'prefer_not_to_say';
