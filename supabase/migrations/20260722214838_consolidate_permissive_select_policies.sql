-- Consolidate overlapping permissive SELECT policies. Older owner policies
-- without an explicit TO clause applied to PUBLIC (including anon); all client
-- data access in this app is intended for signed-in users.
do $$
declare
  target record;
  policy record;
  select_expression text;
  split_name text;
begin
  for target in
    select schemaname, tablename
    from pg_policies
    where schemaname = 'public'
      and permissive = 'PERMISSIVE'
      and cmd in ('ALL', 'SELECT')
      and (
        roles @> array['public']::name[]
        or roles @> array['authenticated']::name[]
      )
    group by schemaname, tablename
    having count(*) > 1
  loop
    select string_agg(format('(%s)', qual), ' or ' order by policyname)
      into select_expression
    from pg_policies
    where schemaname = target.schemaname
      and tablename = target.tablename
      and permissive = 'PERMISSIVE'
      and cmd in ('ALL', 'SELECT')
      and qual is not null
      and (
        roles @> array['public']::name[]
        or roles @> array['authenticated']::name[]
      );

    for policy in
      select policyname, cmd, qual, with_check
      from pg_policies
      where schemaname = target.schemaname
        and tablename = target.tablename
        and permissive = 'PERMISSIVE'
        and cmd in ('ALL', 'SELECT')
        and (
          roles @> array['public']::name[]
          or roles @> array['authenticated']::name[]
        )
    loop
      execute format(
        'drop policy %I on %I.%I',
        policy.policyname,
        target.schemaname,
        target.tablename
      );

      if policy.cmd = 'ALL' then
        split_name := policy.policyname || ' insert';
        execute format(
          'create policy %I on %I.%I for insert to authenticated with check (%s)',
          split_name,
          target.schemaname,
          target.tablename,
          coalesce(policy.with_check, 'true')
        );

        split_name := policy.policyname || ' update';
        execute format(
          'create policy %I on %I.%I for update to authenticated using (%s) with check (%s)',
          split_name,
          target.schemaname,
          target.tablename,
          coalesce(policy.qual, 'true'),
          coalesce(policy.with_check, policy.qual, 'true')
        );

        split_name := policy.policyname || ' delete';
        execute format(
          'create policy %I on %I.%I for delete to authenticated using (%s)',
          split_name,
          target.schemaname,
          target.tablename,
          coalesce(policy.qual, 'true')
        );
      end if;
    end loop;

    execute format(
      'create policy %I on %I.%I for select to authenticated using (%s)',
      'consolidated select access',
      target.schemaname,
      target.tablename,
      coalesce(select_expression, 'false')
    );
  end loop;

  -- Policies not involved in a SELECT overlap should still never target anon.
  for policy in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and roles @> array['public']::name[]
  loop
    execute format(
      'alter policy %I on %I.%I to authenticated',
      policy.policyname,
      policy.schemaname,
      policy.tablename
    );
  end loop;
end
$$;
