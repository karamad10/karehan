-- Extra job-posting attributes for the seeker job search (experience level,
-- education/nationality/gender requirements, designation). Plain optional columns
-- on public.jobs; existing "read active jobs" RLS already covers them.

create type public.experience_level as enum ('entry', 'mid', 'senior', 'executive');

alter table public.jobs
  add column experience_level public.experience_level,
  add column nationality_requirement text,
  add column education_level_required public.education_level,
  add column gender_preference public.gender,
  add column designation text;

create index jobs_experience_level_idx on public.jobs(experience_level);
create index jobs_education_required_idx on public.jobs(education_level_required);
create index jobs_gender_preference_idx on public.jobs(gender_preference);
