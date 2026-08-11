-- Education grade with a grading system (audit #6). Previously there was no
-- grade field; add one that is validated against the chosen system so values
-- like "1000" can't be stored. grade is kept as text to hold both numeric
-- systems and class-based grades.
alter table public.education
  add column if not exists grade_system text
    check (grade_system is null or grade_system in ('percentage','gpa_4','gpa_5','class')),
  add column if not exists grade text;

-- Server-side range enforcement mirroring the client (validateGrade).
create or replace function public.enforce_education_grade()
returns trigger language plpgsql security invoker set search_path = public as $$
declare n numeric;
begin
  if new.grade is null or new.grade = '' or new.grade_system is null then
    return new;
  end if;
  if new.grade_system = 'class' then
    if new.grade not in ('First Class','Upper Second Class','Lower Second Class','Third Class','Pass') then
      raise exception 'invalid class-based grade';
    end if;
    return new;
  end if;
  begin
    n := new.grade::numeric;
  exception when others then
    raise exception 'grade must be a number for grade_system %', new.grade_system;
  end;
  if new.grade_system = 'percentage' and (n < 0 or n > 100) then
    raise exception 'percentage grade must be between 0 and 100';
  elsif new.grade_system = 'gpa_4' and (n < 0 or n > 4) then
    raise exception 'GPA must be between 0 and 4';
  elsif new.grade_system = 'gpa_5' and (n < 0 or n > 5) then
    raise exception 'GPA must be between 0 and 5';
  end if;
  return new;
end; $$;

create trigger education_grade_check
  before insert or update on public.education
  for each row execute function public.enforce_education_grade();
