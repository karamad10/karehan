-- Evaluate auth.uid() once per statement instead of once per candidate row.
-- Rebuild each affected policy expression from PostgreSQL's parsed catalog
-- representation so its roles, command, permissiveness, and predicates remain
-- otherwise unchanged.
do $$
declare
  policy record;
  using_expression text;
  check_expression text;
  statement text;
begin
  for policy in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname in ('public', 'storage')
      and (
        coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%'
      )
  loop
    using_expression := case
      when policy.qual is null then null
      else replace(policy.qual, 'auth.uid()', '(select auth.uid())')
    end;
    check_expression := case
      when policy.with_check is null then null
      else replace(policy.with_check, 'auth.uid()', '(select auth.uid())')
    end;

    statement := format(
      'alter policy %I on %I.%I',
      policy.policyname,
      policy.schemaname,
      policy.tablename
    );
    if using_expression is not null then
      statement := statement || format(' using (%s)', using_expression);
    end if;
    if check_expression is not null then
      statement := statement || format(' with check (%s)', check_expression);
    end if;

    execute statement;
  end loop;
end
$$;
