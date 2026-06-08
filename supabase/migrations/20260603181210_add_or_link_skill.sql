-- server-side dedupe + link (bypasses the SELECT-RLS visibility gap)
create or replace function public.add_or_link_skill(p_name text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  norm text := lower(trim(p_name));
  sid uuid;
begin
  if norm = '' then raise exception 'empty skill name'; end if;
  select id into sid from public.skills where name_normalized = norm limit 1;
  if sid is null then
    insert into public.skills (name, name_normalized, is_custom, created_by)
    values (trim(p_name), norm, true, auth.uid())
    returning id into sid;
  end if;
  insert into public.job_seeker_skills (profile_id, skill_id)
  values (auth.uid(), sid)
  on conflict (profile_id, skill_id) do nothing;
  return sid;
end; $$;
revoke all on function public.add_or_link_skill(text) from public;
grant execute on function public.add_or_link_skill(text) to authenticated;

-- allow reading predefined, own custom, OR any skill the user has linked (so hub chips show names)
drop policy "read predefined or own skills" on public.skills;
create policy "read predefined, own, or linked skills" on public.skills
  for select using (
    is_custom = false
    or created_by = auth.uid()
    or exists (select 1 from public.job_seeker_skills jss where jss.skill_id = id and jss.profile_id = auth.uid())
  );
