-- Structured seeker attributes for the advanced candidate search.
-- New enums + columns on public.job_seeker_profiles. All columns are optional so
-- existing profiles stay valid; employers can already read these rows via the
-- "employers browse seeker details" policy (20260624150100_job_invites.sql), so
-- no RLS change is needed for plain columns.

create type public.gender as enum ('male', 'female', 'other');
create type public.visa_status as enum ('own_visa', 'needs_sponsorship', 'transferable', 'visit_visa');
create type public.notice_period as enum ('immediate', '15_days', '1_month', '2_months', '3_months');
create type public.education_level as enum ('high_school', 'diploma', 'bachelors', 'masters', 'phd');
create type public.language_level as enum ('basic', 'conversational', 'fluent', 'native');

alter table public.job_seeker_profiles
  add column date_of_birth date,
  add column gender public.gender,
  add column nationality text,
  add column willing_to_relocate boolean not null default false,
  add column visa_status public.visa_status,
  add column notice_period public.notice_period,
  add column has_driving_license boolean not null default false,
  add column driving_license_type text,
  add column education_level public.education_level,
  add column field_of_study text,
  add column total_experience_years smallint,
  add column desired_salary int,
  add column desired_salary_currency text;

alter table public.job_seeker_profiles
  add constraint job_seeker_experience_range
    check (total_experience_years is null or (total_experience_years >= 0 and total_experience_years <= 60)),
  add constraint job_seeker_desired_salary_range
    check (desired_salary is null or (desired_salary > 0 and desired_salary <= 100000000));

-- Indexes for the server-side candidate filters.
create index job_seeker_gender_idx on public.job_seeker_profiles(gender);
create index job_seeker_nationality_idx on public.job_seeker_profiles(nationality);
create index job_seeker_visa_idx on public.job_seeker_profiles(visa_status);
create index job_seeker_notice_idx on public.job_seeker_profiles(notice_period);
create index job_seeker_education_idx on public.job_seeker_profiles(education_level);
create index job_seeker_dob_idx on public.job_seeker_profiles(date_of_birth);
create index job_seeker_experience_idx on public.job_seeker_profiles(total_experience_years);
create index job_seeker_desired_salary_idx on public.job_seeker_profiles(desired_salary);
