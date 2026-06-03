create table public.job_seeker_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  location text,
  phone text,
  headline text,
  bio text,
  cv_url text,
  completeness_pct int not null default 0
);

create table public.employer_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  company_name text,
  logo_url text,
  industry text,
  size text,
  website text,
  hq_location text,
  email_domain_verified boolean not null default false,
  license_verified boolean not null default false
);
