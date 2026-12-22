-- Heavy UAT/demo seed data.
--
-- Login password for all seeded auth users: TestData!2026
-- All seeded profiles and jobs are marked is_test_data=true and expire 60 days
-- after the seed is run. See public.cleanup_expired_test_data().

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions, auth;

create temp table seed_users (
  id uuid primary key,
  email text not null unique,
  role public.user_role not null,
  full_name text not null,
  ordinal int not null
);

insert into seed_users (id, email, role, full_name, ordinal)
select
  ('00000000-0000-0000-0001-' || lpad(i::text, 12, '0'))::uuid,
  format('test-employer-%s@talentsouq.test', lpad(i::text, 3, '0')),
  'employer'::public.user_role,
  '[TEST] ' || (array[
    'Pearl Logistics','Falcon Fintech','Oasis Health','Dune Hospitality','Gulf Cloud',
    'Marina Retail','Atlas Construction','Saffron Education','Nexa Cyber','Harbor Legal',
    'Cedar Energy','Riyadh Robotics','Doha Design Lab','Manama Markets','Kuwait Care',
    'Muscat Mobility','Jeddah Journeys','Abu Dhabi Analytics','Qatar Quantum','Bahrain Foods',
    'Emirates Events','Sage Staffing','Palm Properties','Desert Data','Majlis Media',
    'Crescent Capital','Souq Supply','Horizon Hotels','Bayt Biotech','Urban Utilities',
    'Misk Manufacturing','Tigris Trading','Levant Learning','Red Sea Renewables',
    'GCC Games','Nomad Networks'
  ])[i] || ' Hiring',
  i
from generate_series(1, 36) as g(i)
union all
select
  ('00000000-0000-0000-0002-' || lpad(i::text, 12, '0'))::uuid,
  format('test-seeker-%s@talentsouq.test', lpad(i::text, 3, '0')),
  'job_seeker'::public.user_role,
  '[TEST] ' || (array[
    'Aisha Khan','Omar Haddad','Layla Mansour','Yousef Ali','Maya Nasser',
    'Karim Saleh','Noura Faris','Zain Rahman','Sara Qureshi','Hassan Noor',
    'Mariam Saeed','Faisal Hamdan','Rana Boulos','Tariq Aziz','Huda Jaber',
    'Bilal Omar','Noor Ahmed','Samir Malik','Dina Khalil','Adel Rashid'
  ])[((i - 1) % 20) + 1] || ' ' || lpad(i::text, 3, '0'),
  i
from generate_series(1, 250) as g(i)
union all
select
  ('00000000-0000-0000-0003-' || lpad(i::text, 12, '0'))::uuid,
  format('test-admin-%s@talentsouq.test', lpad(i::text, 2, '0')),
  'admin'::public.user_role,
  '[TEST] Platform Admin ' || i,
  i
from generate_series(1, 2) as g(i);

-- Re-running the seed replaces the previous generated UAT world.
delete from auth.users
where id in (select id from seed_users);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
)
select
  '00000000-0000-0000-0000-000000000000'::uuid,
  id,
  'authenticated',
  'authenticated',
  email,
  crypt('TestData!2026', gen_salt('bf')),
  now(),
  now() - ((ordinal % 12) || ' hours')::interval,
  jsonb_build_object('provider', 'email', 'providers', array['email']),
  jsonb_build_object(
    'role', role::text,
    'full_name', full_name,
    'is_test_data', true,
    'test_data_label', 'seed:uat-heavy'
  ),
  now() - ((ordinal % 20) || ' days')::interval,
  now(),
  '',
  '',
  '',
  ''
from seed_users;

do $$
declare
  identity_id_type text;
begin
  select data_type
    into identity_id_type
  from information_schema.columns
  where table_schema = 'auth'
    and table_name = 'identities'
    and column_name = 'id';

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'auth'
      and table_name = 'identities'
      and column_name = 'provider_id'
  ) then
    if identity_id_type = 'uuid' then
      execute $sql$
        insert into auth.identities (
          id,
          user_id,
          identity_data,
          provider,
          provider_id,
          last_sign_in_at,
          created_at,
          updated_at
        )
        select
          gen_random_uuid(),
          id,
          jsonb_build_object(
            'sub', id::text,
            'email', email,
            'email_verified', true,
            'phone_verified', false
          ),
          'email',
          id::text,
          now(),
          now(),
          now()
        from pg_temp.seed_users
      $sql$;
    else
      execute $sql$
        insert into auth.identities (
          id,
          user_id,
          identity_data,
          provider,
          provider_id,
          last_sign_in_at,
          created_at,
          updated_at
        )
        select
          id::text,
          id,
          jsonb_build_object(
            'sub', id::text,
            'email', email,
            'email_verified', true,
            'phone_verified', false
          ),
          'email',
          id::text,
          now(),
          now(),
          now()
        from pg_temp.seed_users
      $sql$;
    end if;
  else
    execute $sql$
      insert into auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      )
      select
        id,
        id,
        jsonb_build_object(
          'sub', id::text,
          'email', email,
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        now(),
        now(),
        now()
      from pg_temp.seed_users
    $sql$;
  end if;
end;
$$;

alter table public.profiles disable trigger profiles_guard_privileged;

update public.profiles p
set
  is_test_data = true,
  test_data_expires_at = now() + interval '60 days',
  test_data_label = 'seed:uat-heavy',
  onboarding_completed = true,
  status = case
    when u.role = 'job_seeker' and u.ordinal in (17, 54, 91) then 'suspended'::public.account_status
    when u.role = 'employer' and u.ordinal in (12, 31) then 'suspended'::public.account_status
    else 'active'::public.account_status
  end,
  last_active_at = now() - ((u.ordinal % 15) || ' hours')::interval,
  avatar_url = format('https://api.dicebear.com/8.x/initials/svg?seed=%s', replace(u.full_name, ' ', '-'))
from seed_users u
where p.id = u.id;

-- B2: both test admins are owners (the E2E suite changes test-admin-02's role).
update public.profiles set role = 'admin', admin_role = 'owner'
where id in (select id from seed_users where role = 'admin');

alter table public.profiles enable trigger profiles_guard_privileged;

update public.employer_profiles ep
set
  company_name = '[TEST] ' || companies.name,
  industry = companies.industry,
  size = (array['1-10','11-50','51-200','201-500','501-1000','1000+'])[((u.ordinal - 1) % 6) + 1],
  website = format('https://test-%s.example.com', lower(replace(companies.name, ' ', '-'))),
  hq_location = (array['Dubai, UAE','Riyadh, Saudi Arabia','Doha, Qatar','Kuwait City, Kuwait','Manama, Bahrain','Muscat, Oman','Jeddah, Saudi Arabia','Abu Dhabi, UAE'])[((u.ordinal - 1) % 8) + 1],
  email_domain_verified = (u.ordinal % 3 <> 0),
  license_verified = (u.ordinal % 4 <> 0),
  description = format('[TEST DATA] %s is a seeded employer profile for UAT coverage across hiring workflows.', companies.name),
  contact_name = replace(u.full_name, '[TEST] ', ''),
  contact_email = u.email,
  contact_phone = '+9715000' || lpad(u.ordinal::text, 4, '0')
from seed_users u
join lateral (
  select
    (array[
      'Pearl Logistics','Falcon Fintech','Oasis Health','Dune Hospitality','Gulf Cloud',
      'Marina Retail','Atlas Construction','Saffron Education','Nexa Cyber','Harbor Legal',
      'Cedar Energy','Riyadh Robotics','Doha Design Lab','Manama Markets','Kuwait Care',
      'Muscat Mobility','Jeddah Journeys','Abu Dhabi Analytics','Qatar Quantum','Bahrain Foods',
      'Emirates Events','Sage Staffing','Palm Properties','Desert Data','Majlis Media',
      'Crescent Capital','Souq Supply','Horizon Hotels','Bayt Biotech','Urban Utilities',
      'Misk Manufacturing','Tigris Trading','Levant Learning','Red Sea Renewables',
      'GCC Games','Nomad Networks'
    ])[u.ordinal] as name,
    (array[
      'Logistics','Finance','Healthcare','Hospitality','Engineering','Retail',
      'Construction','Education','Security','Legal','Energy','Engineering',
      'Design','Retail','Healthcare','Logistics','Hospitality','Data & Analytics',
      'Engineering','Hospitality','Operations','Human Resources','Construction',
      'Data & Analytics','Marketing','Finance','Logistics','Hospitality',
      'Healthcare','Operations','Manufacturing','Retail','Education','Energy',
      'Product','Engineering'
    ])[u.ordinal] as industry
) companies on true
where ep.profile_id = u.id
  and u.role = 'employer';

insert into public.subscriptions (
  employer_id,
  stripe_customer_id,
  stripe_subscription_id,
  plan,
  status,
  billing_cycle,
  billing_mode,
  term_start,
  term_end,
  current_period_end,
  cancel_at_period_end,
  trial_ends_at,
  updated_at
)
select
  u.id,
  'cus_test_' || lpad(u.ordinal::text, 6, '0'),
  case when u.ordinal <= 30 then 'sub_test_' || lpad(u.ordinal::text, 6, '0') else null end,
  -- A mix of both paid bundles so local dev exercises unlimited balances
  -- (premium) and capped ones (basic) rather than only one shape.
  case
    when u.ordinal <= 15 then 'premium'
    when u.ordinal <= 30 then 'basic'
    else 'free'
  end,
  case
    when u.ordinal <= 24 then 'active'
    when u.ordinal <= 30 then 'trialing'
    when u.ordinal <= 33 then 'free'
    else 'past_due'
  end,
  case when u.ordinal % 2 = 0 then 'yearly' else 'monthly' end,
  case when u.ordinal % 2 = 0 then 'upfront' else 'installments' end,
  -- Terms deliberately start in the past so the annual quota windows are
  -- mid-flight and the monthly ones have already stepped at least once.
  case when u.ordinal <= 30 then now() - ((u.ordinal % 5) || ' months')::interval else null end,
  case when u.ordinal <= 30 then now() + ((12 - (u.ordinal % 5)) || ' months')::interval else null end,
  now() + ((30 + u.ordinal) || ' days')::interval,
  (u.ordinal in (23, 24, 34)),
  case when u.ordinal between 25 and 30 then now() + ((15 + u.ordinal) || ' days')::interval else null end,
  now()
from seed_users u
where u.role = 'employer'
on conflict (employer_id) do update set
  stripe_customer_id = excluded.stripe_customer_id,
  stripe_subscription_id = excluded.stripe_subscription_id,
  plan = excluded.plan,
  status = excluded.status,
  billing_cycle = excluded.billing_cycle,
  billing_mode = excluded.billing_mode,
  term_start = excluded.term_start,
  term_end = excluded.term_end,
  current_period_end = excluded.current_period_end,
  cancel_at_period_end = excluded.cancel_at_period_end,
  trial_ends_at = excluded.trial_ends_at,
  updated_at = excluded.updated_at;

update public.job_seeker_profiles sp
set
  location = (array['Dubai, UAE','Riyadh, Saudi Arabia','Doha, Qatar','Kuwait City, Kuwait','Manama, Bahrain','Muscat, Oman','Remote - GCC','Jeddah, Saudi Arabia','Abu Dhabi, UAE','Sharjah, UAE'])[((u.ordinal - 1) % 10) + 1],
  phone = '+971555' || lpad(u.ordinal::text, 5, '0'),
  headline = '[TEST] ' || (array[
    'Frontend Engineer','Registered Nurse','Operations Coordinator','Product Manager',
    'Financial Analyst','Sales Executive','Customer Success Specialist','UX Designer',
    'Data Analyst','HR Generalist','Logistics Planner','Marketing Manager'
  ])[((u.ordinal - 1) % 12) + 1],
  bio = '[TEST DATA] Seeded candidate with varied profile completeness, skills, applications, and invite states.',
  cv_url = format('https://example.com/test-cvs/seeker-%s.pdf', lpad(u.ordinal::text, 3, '0')),
  completeness_pct = case when u.ordinal % 5 = 0 then 65 when u.ordinal % 7 = 0 then 82 else 100 end,
  linkedin_url = format('https://linkedin.example.com/test-seeker-%s', lpad(u.ordinal::text, 3, '0')),
  website_url = case when u.ordinal % 4 = 0 then format('https://portfolio.example.com/test-seeker-%s', lpad(u.ordinal::text, 3, '0')) else null end,
  github_url = case when u.ordinal % 6 = 0 then format('https://github.example.com/test-seeker-%s', lpad(u.ordinal::text, 3, '0')) else null end,
  date_of_birth = (date '1970-01-01' + ((7000 + (u.ordinal * 137) % 9000) || ' days')::interval)::date,
  gender = (array['male','female','other'])[((u.ordinal - 1) % 3) + 1]::public.gender,
  nationality = (array['Saudi','Emirati','Egyptian','Indian','Pakistani','Filipino','Jordanian','Lebanese','British','Sudanese'])[((u.ordinal - 1) % 10) + 1],
  willing_to_relocate = (u.ordinal % 3 <> 0),
  visa_status = (array['own_visa','needs_sponsorship','transferable','visit_visa'])[((u.ordinal - 1) % 4) + 1]::public.visa_status,
  notice_period = (array['immediate','15_days','1_month','2_months','3_months'])[((u.ordinal - 1) % 5) + 1]::public.notice_period,
  has_driving_license = (u.ordinal % 2 = 0),
  driving_license_type = case when u.ordinal % 2 = 0 then (array['Light vehicle','Heavy vehicle','Motorcycle'])[((u.ordinal - 1) % 3) + 1] else null end,
  education_level = (array['high_school','diploma','bachelors','masters','phd'])[((u.ordinal - 1) % 5) + 1]::public.education_level,
  field_of_study = (array['Computer Science','Business Administration','Nursing','Finance','Design','Logistics'])[((u.ordinal - 1) % 6) + 1],
  total_experience_years = (u.ordinal % 20)::smallint,
  desired_salary = 6000 + ((u.ordinal % 16) * 1000),
  desired_salary_currency = (array['AED','SAR','QAR','KWD','BHD','OMR'])[((u.ordinal - 1) % 6) + 1]
from seed_users u
where sp.profile_id = u.id
  and u.role = 'job_seeker';

-- Seeded seeker languages (with proficiency) and certifications.
insert into public.job_seeker_languages (profile_id, language_id, level)
select
  u.id,
  l.id,
  (array['basic','conversational','fluent','native'])[((u.ordinal + g.n - 1) % 4) + 1]::public.language_level
from seed_users u
cross join generate_series(0, 1) as g(n)
join lateral (
  select id from public.languages
  order by name_normalized
  offset ((u.ordinal + g.n * 5) % greatest((select count(*) from public.languages), 1))
  limit 1
) l on true
where u.role = 'job_seeker'
on conflict do nothing;

insert into public.certifications (name, name_normalized, is_custom) values
  ('PMP','pmp',false),('CPA','cpa',false),('AWS Certified Solutions Architect','aws certified solutions architect',false),
  ('CFA','cfa',false),('CCNA','ccna',false),('BLS','bls',false),('IELTS','ielts',false),('Six Sigma','six sigma',false)
on conflict (name_normalized) do nothing;

insert into public.job_seeker_certifications (profile_id, certification_id)
select
  u.id,
  c.id
from seed_users u
join lateral (
  select id from public.certifications
  where is_custom = false
  order by name_normalized
  offset (u.ordinal % 8)
  limit 1
) c on true
where u.role = 'job_seeker'
  and u.ordinal % 2 = 0
on conflict do nothing;

insert into public.work_experience (profile_id, title, company, start_date, end_date, is_current, description)
select
  u.id,
  (array['Associate','Specialist','Coordinator','Lead','Manager'])[((u.ordinal + x.n - 1) % 5) + 1] || ' ' ||
    (array['Operations','Engineering','Sales','Finance','Design','Support'])[((u.ordinal - 1) % 6) + 1],
  '[TEST] ' || (array['Gulf Labs','Souq Group','Palm Services','Harbor Co','Sage Works','Atlas Partners'])[((u.ordinal + x.n - 1) % 6) + 1],
  (current_date - ((365 * (x.n + (u.ordinal % 5) + 1)) || ' days')::interval)::date,
  case when x.n = 1 then null else (current_date - ((180 * x.n) || ' days')::interval)::date end,
  (x.n = 1),
  '[TEST DATA] Seeded work history for applicant profile coverage.'
from seed_users u
cross join generate_series(1, 2) as x(n)
where u.role = 'job_seeker'
on conflict do nothing;

insert into public.education (profile_id, institution, degree, field_of_study, start_year, end_year, description)
select
  u.id,
  '[TEST] ' || (array['Gulf University','MENA Business School','Dubai Technical College','Riyadh Institute','Doha Academy'])[((u.ordinal - 1) % 5) + 1],
  (array['BSc','BA','MBA','Diploma','MSc'])[((u.ordinal - 1) % 5) + 1],
  (array['Computer Science','Business Administration','Nursing','Finance','Design','Logistics'])[((u.ordinal - 1) % 6) + 1],
  2010 + (u.ordinal % 7),
  2014 + (u.ordinal % 8),
  '[TEST DATA] Seeded education record.'
from seed_users u
where u.role = 'job_seeker'
on conflict do nothing;

with skill_pool as (
  select id, row_number() over (order by name_normalized) as rn, count(*) over () as total
  from public.skills
),
wanted as (
  select
    u.id as profile_id,
    (((u.ordinal + (g.n * 7)) - 1) % max(sp.total)) + 1 as rn
  from seed_users u
  cross join generate_series(0, 4) as g(n)
  cross join skill_pool sp
  where u.role = 'job_seeker'
  group by u.id, u.ordinal, g.n
)
insert into public.job_seeker_skills (profile_id, skill_id)
select wanted.profile_id, skill_pool.id
from wanted
join skill_pool on skill_pool.rn = wanted.rn
on conflict do nothing;

insert into public.jobs (
  id,
  employer_id,
  title,
  category,
  employment_type,
  location_mode,
  location_text,
  salary_min,
  salary_max,
  salary_currency,
  salary_period,
  description,
  application_deadline,
  status,
  is_featured,
  hidden_by_admin,
  moderation_reason,
  apply_url,
  experience_min,
  experience_max,
  experience_level,
  nationality_requirement,
  education_level_required,
  gender_preference,
  designation,
  is_test_data,
  test_data_expires_at,
  test_data_label,
  created_at,
  updated_at
)
select
  ('00000000-0000-0000-0004-' || lpad(i::text, 12, '0'))::uuid,
  case
    when i <= 180 then ('00000000-0000-0000-0001-' || lpad((((i - 1) % 30) + 1)::text, 12, '0'))::uuid
    else ('00000000-0000-0000-0001-' || lpad((((i - 181) % 36) + 1)::text, 12, '0'))::uuid
  end,
  '[TEST] ' || categories[((i - 1) % array_length(categories, 1)) + 1] || ' ' ||
    titles[((i - 1) % array_length(titles, 1)) + 1] || ' ' || lpad(i::text, 3, '0'),
  categories[((i - 1) % array_length(categories, 1)) + 1],
  (array['full_time','part_time','contract','freelance'])[((i - 1) % 4) + 1]::public.employment_type,
  (array['on_site','remote','hybrid'])[((i - 1) % 3) + 1]::public.location_mode,
  locations[((i - 1) % array_length(locations, 1)) + 1],
  7000 + ((i % 18) * 500),
  11000 + ((i % 22) * 750),
  (array['AED','SAR','QAR','KWD','BHD','OMR'])[((i - 1) % 6) + 1],
  'monthly',
  '[TEST DATA] Seeded UAT job. Covers sector, employment type, location mode, salary, moderation, featured, active/paused/closed, and external apply paths.',
  (case when i <= 180 then current_date + ((14 + (i % 60)) || ' days')::interval else current_date - ((i % 20) || ' days')::interval end)::date,
  case when i <= 180 then 'active' when i <= 195 then 'paused' else 'closed' end::public.job_status,
  -- is_featured. Gated on the poster being Premium (employer ordinal <= 15, see
  -- the subscriptions seed above): featuring is Premium-only now, and
  -- enforce_job_plan_limits rejects the row otherwise.
  (i <= 180 and i % 9 = 0 and (((i - 1) % 30) + 1) <= 15),
  (i > 180 and i % 7 = 0),
  case when i > 180 and i % 7 = 0 then '[TEST] Hidden by admin moderation scenario' else null end,
  case when i % 6 = 0 then format('https://apply.example.com/test-job-%s', lpad(i::text, 3, '0')) else null end,
  (i % 6)::smallint,
  ((i % 6) + 3)::smallint,
  (array['entry','mid','senior','executive'])[((i - 1) % 4) + 1]::public.experience_level,
  case when i % 4 = 0 then (array['Saudi','Emirati','Any GCC','Any'])[((i - 1) % 4) + 1] else null end,
  case when i % 3 = 0 then (array['high_school','diploma','bachelors','masters','phd'])[((i - 1) % 5) + 1]::public.education_level else null end,
  case when i % 5 = 0 then (array['male','female'])[((i - 1) % 2) + 1]::public.gender else null end,
  '[TEST] ' || titles[((i - 1) % array_length(titles, 1)) + 1] || ' ' || lpad(i::text, 3, '0'),
  true,
  now() + interval '60 days',
  'seed:uat-heavy',
  now() - ((i % 21) || ' days')::interval,
  now()
from generate_series(1, 250) as g(i)
cross join (
  select
    array[
      'Engineering','Design','Product','Sales','Marketing','Finance','Human Resources',
      'Operations','Customer Service','Healthcare','Education','Legal','Logistics',
      'Hospitality','Construction','Administration','Data & Analytics','Security',
      'Retail','Other'
    ] as categories,
    array[
      'Specialist','Coordinator','Lead','Manager','Analyst','Associate','Consultant',
      'Engineer','Designer','Supervisor','Advisor','Director'
    ] as titles,
    array[
      'Dubai, UAE','Riyadh, Saudi Arabia','Doha, Qatar','Kuwait City, Kuwait',
      'Manama, Bahrain','Muscat, Oman','Remote - GCC','Jeddah, Saudi Arabia',
      'Abu Dhabi, UAE','Sharjah, UAE'
    ] as locations
) config
on conflict (id) do update set
  title = excluded.title,
  status = excluded.status,
  is_test_data = excluded.is_test_data,
  test_data_expires_at = excluded.test_data_expires_at,
  test_data_label = excluded.test_data_label,
  updated_at = excluded.updated_at;

-- Give the 250 jobs and 250 candidates deterministic, varied test embeddings.
-- Previously the seed created hundreds of records but left every embedding
-- null, so the AI matcher correctly returned an empty result every time.
-- One-hot vectors keep local seeding API-free while still exercising nearest-
-- neighbour ranking across all 20 job categories.
update public.jobs j
set
  embedding = (
    '[' || array_to_string(array(
      select case when n = (((substring(j.id::text from 25))::bigint - 1) % 20) + 1 then '1' else '0' end
      from generate_series(1, 1024) n
    ), ',') || ']'
  )::extensions.vector,
  embedding_updated_at = now()
where j.test_data_label = 'seed:uat-heavy';

update public.job_seeker_profiles sp
set
  ai_match_enabled = true,
  intent_text = 'Seeded candidate matching intent',
  intent_parsed = jsonb_build_object('summary', 'Seeded candidate seeking a matching role'),
  intent_embedding = (
    '[' || array_to_string(array(
      select case when n = (((substring(sp.profile_id::text from 25))::bigint - 1) % 20) + 1 then '1' else '0' end
      from generate_series(1, 1024) n
    ), ',') || ']'
  )::extensions.vector
from public.profiles p
where p.id = sp.profile_id and p.test_data_label = 'seed:uat-heavy';

update public.employer_profiles ep
set
  ai_match_enabled = true,
  intent_text = 'Seeded employer matching intent',
  intent_parsed = jsonb_build_object('summary', 'Seeded employer hiring a matching candidate'),
  intent_embedding = (
    '[' || array_to_string(array(
      select case when n = (((substring(ep.profile_id::text from 25))::bigint - 1) % 20) + 1 then '1' else '0' end
      from generate_series(1, 1024) n
    ), ',') || ']'
  )::extensions.vector
from public.profiles p
where p.id = ep.profile_id and p.test_data_label = 'seed:uat-heavy';

insert into public.job_skills (job_id, skill_id)
select j.id, s.id
from public.jobs j
join lateral (
  values
    (case j.category
      when 'Engineering' then 'typescript'
      when 'Design' then 'figma'
      when 'Product' then 'product management'
      when 'Sales' then 'sales'
      when 'Marketing' then 'digital marketing'
      when 'Finance' then 'finance'
      when 'Human Resources' then 'recruiting'
      when 'Operations' then 'operations'
      when 'Customer Service' then 'customer service'
      when 'Healthcare' then 'communication'
      when 'Education' then 'communication'
      when 'Legal' then 'english'
      when 'Logistics' then 'logistics'
      when 'Hospitality' then 'customer service'
      when 'Construction' then 'project management'
      when 'Administration' then 'excel'
      when 'Data & Analytics' then 'data analysis'
      when 'Security' then 'cybersecurity'
      when 'Retail' then 'sales'
      else 'communication'
    end),
    ('english'),
    ('arabic'),
    ('leadership')
) wanted(name_normalized) on true
join public.skills s on s.name_normalized = wanted.name_normalized
where j.is_test_data = true
  and j.test_data_label = 'seed:uat-heavy'
on conflict do nothing;

insert into public.applications (id, job_id, seeker_id, cover_letter, status, is_external, created_at, updated_at)
select
  ('00000000-0000-0000-0005-' || lpad(((u.ordinal * 10) + g.n)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0004-' || lpad(((((u.ordinal * 3) + (g.n * 17) - 1) % 180) + 1)::text, 12, '0'))::uuid,
  u.id,
  case when g.n = 4 then null else '[TEST DATA] Seeded cover letter for application pipeline coverage.' end,
  (array['submitted','under_review','shortlisted','rejected','hired'])[((u.ordinal + g.n - 1) % 5) + 1]::public.application_status,
  (g.n = 4),
  now() - (((u.ordinal + g.n) % 18) || ' days')::interval,
  now()
from seed_users u
cross join generate_series(1, 4) as g(n)
where u.role = 'job_seeker'
on conflict (job_id, seeker_id) do nothing;

insert into public.application_notes (application_id, employer_id, body, updated_at)
select
  a.id,
  j.employer_id,
  '[TEST DATA] Private employer note covering applicant note UI state #' || row_number() over (order by a.created_at, a.id),
  now()
from public.applications a
join public.jobs j on j.id = a.job_id
join public.profiles p on p.id = a.seeker_id
where p.is_test_data = true
  and j.is_test_data = true
  and not a.is_external
order by a.created_at, a.id
limit 160
on conflict (application_id) do update set
  body = excluded.body,
  updated_at = excluded.updated_at;

insert into public.job_bookmarks (seeker_id, job_id, created_at)
select
  u.id,
  ('00000000-0000-0000-0004-' || lpad(((((u.ordinal * 5) + (g.n * 11) - 1) % 180) + 1)::text, 12, '0'))::uuid,
  now() - ((g.n % 10) || ' days')::interval
from seed_users u
cross join generate_series(1, 8) as g(n)
where u.role = 'job_seeker'
on conflict do nothing;

insert into public.saved_searches (user_id, label, keyword, category, employment_type, location_mode, salary_min, created_at)
select
  u.id,
  '[TEST] ' || (array['Remote tech','Healthcare roles','Sales pipeline','Finance jobs','Operations watch'])[((u.ordinal - 1) % 5) + 1],
  (array['Engineer','Nurse','Sales','Analyst','Coordinator'])[((u.ordinal - 1) % 5) + 1],
  (array['Engineering','Healthcare','Sales','Finance','Operations'])[((u.ordinal - 1) % 5) + 1],
  case when u.ordinal % 3 = 0 then 'full_time' else null end,
  case when u.ordinal % 4 = 0 then 'remote' else null end,
  case when u.ordinal % 5 = 0 then 9000 else null end,
  now()
from seed_users u
where u.role = 'job_seeker'
  and u.ordinal <= 60
on conflict do nothing;

insert into public.job_invites (id, job_id, employer_id, seeker_id, message, status, created_at, updated_at)
select
  ('00000000-0000-0000-0008-' || lpad(((u.ordinal * 10) + g.n)::text, 12, '0'))::uuid,
  j.id,
  j.employer_id,
  u.id,
  '[TEST DATA] Seeded employer invitation for candidate invite coverage.',
  (array['sent','accepted','declined'])[((u.ordinal + g.n - 1) % 3) + 1],
  now() - (((u.ordinal + g.n) % 10) || ' days')::interval,
  now()
from seed_users u
cross join generate_series(1, 2) as g(n)
join public.jobs j on j.id = ('00000000-0000-0000-0004-' || lpad(((((u.ordinal * 7) + (g.n * 13) - 1) % 180) + 1)::text, 12, '0'))::uuid
where u.role = 'job_seeker'
on conflict (job_id, seeker_id) do nothing;

insert into public.posts (id, author_id, body, image_url, image_layout, is_highlighted, created_at, updated_at)
select
  ('00000000-0000-0000-0007-' || lpad(i::text, 12, '0'))::uuid,
  case
    when i % 3 = 0 then ('00000000-0000-0000-0001-' || lpad((((i - 1) % 30) + 1)::text, 12, '0'))::uuid
    else ('00000000-0000-0000-0002-' || lpad((((i - 1) % 120) + 1)::text, 12, '0'))::uuid
  end,
  '[TEST DATA] Seeded feed post #' || i || ' covering highlighted, text-only, and image-layout states.',
  case when i % 4 = 0 then format('https://picsum.photos/seed/talentsouq-test-%s/900/600', i) else null end,
  case when i % 5 = 0 then 'large' else 'cropped' end,
  (i % 9 = 0),
  now() - ((i % 14) || ' days')::interval,
  now()
from generate_series(1, 80) as g(i)
on conflict (id) do update set
  body = excluded.body,
  image_url = excluded.image_url,
  image_layout = excluded.image_layout,
  is_highlighted = excluded.is_highlighted,
  updated_at = excluded.updated_at;

insert into public.follows (follower_id, following_id, created_at)
select
  ('00000000-0000-0000-0002-' || lpad((((i - 1) % 120) + 1)::text, 12, '0'))::uuid,
  case
    when i % 2 = 0 then ('00000000-0000-0000-0001-' || lpad((((i * 7 - 1) % 36) + 1)::text, 12, '0'))::uuid
    else ('00000000-0000-0000-0002-' || lpad((((i * 11 - 1) % 120) + 1)::text, 12, '0'))::uuid
  end,
  now() - ((i % 20) || ' days')::interval
from generate_series(1, 360) as g(i)
where ('00000000-0000-0000-0002-' || lpad((((i - 1) % 120) + 1)::text, 12, '0'))::uuid <>
  case
    when i % 2 = 0 then ('00000000-0000-0000-0001-' || lpad((((i * 7 - 1) % 36) + 1)::text, 12, '0'))::uuid
    else ('00000000-0000-0000-0002-' || lpad((((i * 11 - 1) % 120) + 1)::text, 12, '0'))::uuid
  end
on conflict do nothing;

insert into public.message_threads (
  id,
  participant_a_id,
  participant_b_id,
  seeker_id,
  employer_id,
  job_id,
  premium_pinned,
  created_at,
  updated_at
)
select
  ('00000000-0000-0000-0006-' || lpad(row_number() over (order by a.created_at, a.id)::text, 12, '0'))::uuid,
  case when a.seeker_id::text < j.employer_id::text then a.seeker_id else j.employer_id end,
  case when a.seeker_id::text < j.employer_id::text then j.employer_id else a.seeker_id end,
  a.seeker_id,
  j.employer_id,
  a.job_id,
  exists (
    select 1 from public.subscriptions s
    where s.employer_id = j.employer_id
      -- Pinning a thread is a premium capability, so it tracks the top tier
      -- rather than "has any paid plan".
      and s.plan = 'premium'
      and s.status in ('active', 'trialing')
  ),
  now() - ((row_number() over (order by a.created_at, a.id) % 9) || ' days')::interval,
  now()
from public.applications a
join public.jobs j on j.id = a.job_id
join public.profiles p on p.id = a.seeker_id
where p.is_test_data = true
  and j.is_test_data = true
  and not a.is_external
order by a.created_at, a.id
limit 120
on conflict (seeker_id, employer_id, job_id) where job_id is not null do nothing;

insert into public.messages (thread_id, sender_id, body, created_at)
select
  mt.id,
  case when g.n % 2 = 1 then mt.seeker_id else mt.employer_id end,
  '[TEST DATA] Seeded message ' || g.n || ' in thread for inbox coverage.',
  mt.created_at + ((g.n * 2) || ' hours')::interval
from public.message_threads mt
cross join generate_series(1, 3) as g(n)
join public.jobs j on j.id = mt.job_id
where j.is_test_data = true
on conflict do nothing;

insert into public.notification_preferences (
  user_id,
  push_enabled,
  app_status_updates,
  new_applicants,
  billing_alerts,
  job_alerts,
  updated_at
)
select
  id,
  ordinal % 5 <> 0,
  ordinal % 7 <> 0,
  ordinal % 4 <> 0,
  ordinal % 6 <> 0,
  ordinal % 8 <> 0,
  now()
from seed_users
on conflict (user_id) do update set
  push_enabled = excluded.push_enabled,
  app_status_updates = excluded.app_status_updates,
  new_applicants = excluded.new_applicants,
  billing_alerts = excluded.billing_alerts,
  job_alerts = excluded.job_alerts,
  updated_at = excluded.updated_at;

insert into public.app_feedback (user_id, topic, helpful, created_at, updated_at)
select
  u.id,
  (array['application-status','job-recommendations','candidate-invites'])[((u.ordinal - 1) % 3) + 1],
  u.ordinal % 4 <> 0,
  now() - ((u.ordinal % 8) || ' days')::interval,
  now()
from seed_users u
where u.role = 'job_seeker'
  and u.ordinal <= 90
on conflict (user_id, topic) do update set
  helpful = excluded.helpful,
  updated_at = excluded.updated_at;

-- Mark a realistic mix of generated notifications as read/unread.
update public.notifications n
set read = (extract(second from n.created_at)::int % 3 = 0)
where n.user_id in (select id from seed_users);

select public.cleanup_expired_test_data();

-- B2: the first test admin has an authenticator app already set up, with this
-- fixed TEST-ONLY secret, so the admin E2E suite can type real 6-digit codes
-- (ADMIN_E2E_TOTP_SECRET). test-admin-02 has none and goes through setup.
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
values (
  '00000000-0000-0000-0004-000000000001',
  '00000000-0000-0000-0003-000000000001',
  'E2E authenticator',
  'totp',
  'verified',
  now(),
  now(),
  'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'
)
on conflict (id) do nothing;
