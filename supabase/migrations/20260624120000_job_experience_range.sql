-- Experience range (years) for a job posting. Both optional; when both are set
-- the app enforces min <= max (mirrored in postJobSchema). No RLS change: these
-- are plain columns on the existing public.jobs table.
alter table public.jobs
  add column if not exists experience_min smallint,
  add column if not exists experience_max smallint;

alter table public.jobs
  add constraint jobs_experience_nonneg
    check (
      (experience_min is null or experience_min >= 0)
      and (experience_max is null or experience_max >= 0)
    ),
  add constraint jobs_experience_order
    check (
      experience_min is null
      or experience_max is null
      or experience_min <= experience_max
    );
