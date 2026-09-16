-- ============================================================================
-- Focused UAT data for the HERO login accounts (DevQuickLogin uses -001; -002
-- is included so testers can compare two employer inboxes / two seeker views):
--
--   employers -> test-employer-001@talentsouq.test , test-employer-002@...
--   seekers   -> test-seeker-001@talentsouq.test   , test-seeker-002@...
--   (password for all: TestData!2026)
--
-- Piles LOTS of varied, DISTINCT data onto these accounts so whichever one a
-- tester logs into, they see examples of everything (all job categories,
-- employment types, location modes, salary periods, statuses, featured /
-- moderation / external-apply, full application pipeline, invites, messaging).
-- All jobs are public + spread across every filter so a brand-new user browsing
-- the feed also sees the full range. No redeploy: paste into
-- Supabase Dashboard -> SQL Editor -> Run.
--
-- Requires the base seed (supabase/seed.sql) first, so the bulk supporting cast
-- (seekers 001..120, employers 001..036, jobs 001..210) exists. Guard below
-- stops with a clear message if not.
--
-- Idempotent: stable UUIDs + ON CONFLICT, safe to run repeatedly.
-- Everything is is_test_data=true and expires 60 days after running.
-- Clean up any time with:  select public.cleanup_expired_test_data();
--
-- Id namespaces used by this script (4th UUID group):
--   0009 = hero employer jobs        000a = applicants -> hero jobs
--   000b = invites sent by employers 000c = hero message threads
--   000d = hero seeker applications  000e = invites received by seekers
-- Hero employer ids: 00000000-0000-0000-0001-00000000000{1,2}
-- Hero seeker   ids: 00000000-0000-0000-0002-00000000000{1,2}
-- Per-account offset in generated ids = (ordinal - 1) * 1000 (or *100000 for
-- applications) so employer-001 and employer-002 never collide.
-- ============================================================================

begin;

do $$
begin
  if not exists (select 1 from public.profiles where id = '00000000-0000-0000-0001-000000000001'::uuid)
     or not exists (select 1 from public.profiles where id = '00000000-0000-0000-0001-000000000002'::uuid)
     or not exists (select 1 from public.profiles where id = '00000000-0000-0000-0002-000000000001'::uuid)
     or not exists (select 1 from public.profiles where id = '00000000-0000-0000-0002-000000000002'::uuid) then
    raise exception
      'Base seed not found: run supabase/seed.sql first so test-employer-001/002 and test-seeker-001/002 (and the bulk cast) exist.';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 0. Clear this script's own generated rows first, so re-runs (or an earlier
--    seed:focus-001 run) can't collide on primary keys. Only touches the
--    focus/hero id namespaces + labels below -- never the base seed
--    (seed:uat-heavy) or real user data.
-- ----------------------------------------------------------------------------
delete from public.message_threads where id::text like '00000000-0000-0000-000c-%';
delete from public.job_invites
  where id::text like '00000000-0000-0000-000b-%'
     or id::text like '00000000-0000-0000-000e-%';
delete from public.applications
  where id::text like '00000000-0000-0000-000a-%'
     or id::text like '00000000-0000-0000-000d-%';
delete from public.jobs where test_data_label in ('seed:focus-001', 'seed:focus-hero');
delete from public.work_experience
  where description = '[TEST DATA] Extra work history variation.'
    and profile_id in (
      '00000000-0000-0000-0002-000000000001'::uuid,
      '00000000-0000-0000-0002-000000000002'::uuid
    );

-- ----------------------------------------------------------------------------
-- 1. Both hero employers -> Pro subscription FIRST (unlocks unlimited/featured
--    jobs; free plan caps active jobs at 2 and blocks featured).
-- ----------------------------------------------------------------------------
insert into public.subscriptions (
  employer_id, stripe_customer_id, stripe_subscription_id, plan, status,
  billing_cycle, billing_mode, term_start, term_end,
  current_period_end, cancel_at_period_end, trial_ends_at, updated_at
)
select
  ('00000000-0000-0000-0001-' || lpad(e::text, 12, '0'))::uuid,
  'cus_test_focus' || lpad(e::text, 3, '0'),
  'sub_test_focus' || lpad(e::text, 3, '0'),
  -- One of each paid bundle, so a focus login exercises both the capped
  -- balances (basic) and the unlimited ones (premium). 'pro' is retired.
  case when e = 1 then 'premium' else 'basic' end, 'active',
  case when e = 1 then 'monthly' else 'yearly' end,
  case when e = 1 then 'installments' else 'upfront' end,
  now() - interval '1 month', now() + interval '11 months',
  now() + interval '31 days', false, null, now()
from generate_series(1, 2) as h(e)
on conflict (employer_id) do update set
  plan = excluded.plan,
  status = excluded.status,
  billing_cycle = excluded.billing_cycle,
  billing_mode = excluded.billing_mode,
  term_start = excluded.term_start,
  term_end = excluded.term_end,
  current_period_end = excluded.current_period_end,
  cancel_at_period_end = excluded.cancel_at_period_end,
  updated_at = excluded.updated_at;

-- ----------------------------------------------------------------------------
-- 2. Each hero employer -> 120 distinct jobs (48 real roles x seniority tiers),
--    spanning every employment type, location mode, salary period, status,
--    featured / moderation / external-apply, and requirement combination.
-- ----------------------------------------------------------------------------
insert into public.jobs (
  id, employer_id, title, category, employment_type, location_mode, location_text,
  salary_min, salary_max, salary_currency, salary_period, description,
  application_deadline, status, is_featured, hidden_by_admin, moderation_reason,
  apply_url, experience_min, experience_max, experience_level,
  nationality_requirement, education_level_required, gender_preference,
  designation, is_test_data, test_data_expires_at, test_data_label,
  created_at, updated_at
)
select
  ('00000000-0000-0000-0009-' || lpad((((h.e - 1) * 1000) + i)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0001-' || lpad(h.e::text, 12, '0'))::uuid,
  '[TEST] '
    || spec.tiers[(((i - 1) / array_length(spec.titles, 1)) % array_length(spec.tiers, 1)) + 1]
    || spec.titles[((i - 1) % array_length(spec.titles, 1)) + 1]
    || ' ' || lpad((((h.e - 1) * 1000) + i)::text, 4, '0'),
  spec.cats[((i - 1) % array_length(spec.titles, 1)) + 1],
  (array['full_time','part_time','contract','freelance'])[((i - 1) % 4) + 1]::public.employment_type,
  (array['on_site','remote','hybrid'])[((i - 1) % 3) + 1]::public.location_mode,
  spec.locations[((i - 1 + h.e) % array_length(spec.locations, 1)) + 1],
  6000 + ((i % 22) * 750),
  10000 + ((i % 26) * 850),
  (array['AED','SAR','QAR','KWD','BHD','OMR'])[((i - 1) % 6) + 1],
  (array['monthly','monthly','monthly','yearly','hourly'])[((i - 1) % 5) + 1],
  '[TEST DATA] Focused hero-employer job. Distinct role covering employment type, location mode, salary period, featured, moderation, active/paused/closed and external apply states.',
  (current_date + ((10 + (i % 50)) || ' days')::interval)::date,
  -- All hero jobs are active + not hidden so they are visible to EVERY logged-in
  -- account (RLS allows any authenticated user to read status='active' and
  -- hidden_by_admin=false). Variety is kept in type/location/salary/etc. below.
  'active'::public.job_status,
  (i % 6 = 0),
  false,
  null,
  case when i % 7 = 0 then format('https://apply.example.com/emp%s-job-%s', lpad(h.e::text, 3, '0'), lpad(i::text, 3, '0')) else null end,
  (i % 6)::smallint,
  ((i % 6) + 3)::smallint,
  (array['entry','mid','senior','executive'])[((i - 1) % 4) + 1]::public.experience_level,
  case when i % 4 = 0 then (array['Saudi','Emirati','Any GCC','Any'])[((i - 1) % 4) + 1] else null end,
  case when i % 3 = 0 then (array['high_school','diploma','bachelors','masters','phd'])[((i - 1) % 5) + 1]::public.education_level else null end,
  case when i % 5 = 0 then (array['male','female'])[((i - 1) % 2) + 1]::public.gender else null end,
  spec.tiers[(((i - 1) / array_length(spec.titles, 1)) % array_length(spec.tiers, 1)) + 1]
    || spec.titles[((i - 1) % array_length(spec.titles, 1)) + 1],
  true, now() + interval '60 days', 'seed:focus-hero',
  now() - ((i % 25) || ' days')::interval, now()
from generate_series(1, 2) as h(e)
cross join generate_series(1, 120) as g(i)
cross join (
  select
    -- 48 distinct real roles, each paired to its correct category (parallel arrays).
    array[
      'Frontend Engineer','Backend Engineer','DevOps Engineer','Mobile Developer','QA Engineer',
      'UX Designer','UI Designer','Graphic Designer','Product Designer',
      'Product Manager','Product Owner','Business Analyst',
      'Account Executive','Sales Manager','Business Development Manager',
      'Digital Marketing Specialist','Content Strategist','SEO Specialist',
      'Financial Analyst','Accountant','Auditor',
      'HR Generalist','Talent Acquisition Specialist',
      'Operations Manager','Supply Chain Coordinator',
      'Customer Success Manager','Support Agent',
      'Registered Nurse','Pharmacist','Lab Technician',
      'Teacher','Academic Advisor',
      'Legal Counsel','Paralegal',
      'Logistics Coordinator','Warehouse Supervisor',
      'Hotel Manager','Head Chef',
      'Civil Engineer','Site Supervisor',
      'Office Administrator','Executive Assistant',
      'Data Analyst','Data Scientist',
      'Security Analyst','Cybersecurity Engineer',
      'Retail Store Manager','Cashier'
    ] as titles,
    array[
      'Engineering','Engineering','Engineering','Engineering','Engineering',
      'Design','Design','Design','Design',
      'Product','Product','Product',
      'Sales','Sales','Sales',
      'Marketing','Marketing','Marketing',
      'Finance','Finance','Finance',
      'Human Resources','Human Resources',
      'Operations','Operations',
      'Customer Service','Customer Service',
      'Healthcare','Healthcare','Healthcare',
      'Education','Education',
      'Legal','Legal',
      'Logistics','Logistics',
      'Hospitality','Hospitality',
      'Construction','Construction',
      'Administration','Administration',
      'Data & Analytics','Data & Analytics',
      'Security','Security',
      'Retail','Retail'
    ] as cats,
    array['','Senior ','Lead ','Junior ','Principal ','Head of '] as tiers,
    array['Dubai, UAE','Riyadh, Saudi Arabia','Doha, Qatar','Kuwait City, Kuwait',
          'Manama, Bahrain','Muscat, Oman','Remote - GCC','Jeddah, Saudi Arabia',
          'Abu Dhabi, UAE','Sharjah, UAE'] as locations
) spec
on conflict (id) do update set
  title = excluded.title,
  category = excluded.category,
  status = excluded.status,
  is_featured = excluded.is_featured,
  is_test_data = excluded.is_test_data,
  test_data_expires_at = excluded.test_data_expires_at,
  test_data_label = excluded.test_data_label,
  updated_at = excluded.updated_at;

-- Skills on hero jobs (category-driven + common languages).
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
      when 'Data & Analytics' then 'data analysis'
      when 'Security' then 'cybersecurity'
      when 'Construction' then 'project management'
      when 'Administration' then 'excel'
      when 'Logistics' then 'logistics'
      else 'communication'
    end),
    ('english'),
    ('arabic')
) wanted(name_normalized) on true
join public.skills s on s.name_normalized = wanted.name_normalized
where j.test_data_label = 'seed:focus-hero'
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 3. Applicants INTO each hero employer's jobs (spread of bulk seekers, all
--    5 pipeline statuses).
-- ----------------------------------------------------------------------------
insert into public.applications (id, job_id, seeker_id, cover_letter, status, is_external, created_at, updated_at)
select
  ('00000000-0000-0000-000a-' || lpad((((h.e - 1) * 100000) + (i * 8) + n)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0009-' || lpad((((h.e - 1) * 1000) + i)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0002-' || lpad((((((i * 3) + (n * 13) + (h.e * 7)) - 1) % 120) + 1)::text, 12, '0'))::uuid,
  case when n = 5 then null else '[TEST DATA] Applicant cover letter for pipeline coverage.' end,
  (array['submitted','under_review','shortlisted','rejected','hired'])[((i + n + h.e - 1) % 5) + 1]::public.application_status,
  false,
  now() - (((i + n) % 18) || ' days')::interval, now()
from generate_series(1, 2) as h(e)
cross join generate_series(1, 120) as g(i)
cross join generate_series(1, 5) as s(n)
on conflict (job_id, seeker_id) do nothing;

-- Private employer notes on a slice of those applications.
insert into public.application_notes (application_id, employer_id, body, updated_at)
select
  a.id,
  j.employer_id,
  '[TEST DATA] Private employer note #' || row_number() over (order by a.created_at, a.id),
  now()
from public.applications a
join public.jobs j on j.id = a.job_id
where j.test_data_label = 'seed:focus-hero'
  and not a.is_external
order by a.created_at, a.id
limit 400
on conflict (application_id) do update set
  body = excluded.body,
  updated_at = excluded.updated_at;

-- ----------------------------------------------------------------------------
-- 4. Candidate invites SENT by each hero employer.
-- ----------------------------------------------------------------------------
insert into public.job_invites (id, job_id, employer_id, seeker_id, message, status, created_at, updated_at)
select
  ('00000000-0000-0000-000b-' || lpad((((h.e - 1) * 1000) + i)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0009-' || lpad((((h.e - 1) * 1000) + (((i - 1) % 120) + 1))::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0001-' || lpad(h.e::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0002-' || lpad(((((i * 7) + (h.e * 3) - 1) % 120) + 1)::text, 12, '0'))::uuid,
  '[TEST DATA] Invitation from hero employer to apply.',
  (array['sent','accepted','declined'])[((i - 1) % 3) + 1],
  now() - ((i % 10) || ' days')::interval, now()
from generate_series(1, 2) as h(e)
cross join generate_series(1, 30) as g(i)
on conflict (job_id, seeker_id) do nothing;

-- ----------------------------------------------------------------------------
-- 5. Message threads + messages between hero employers and their applicants.
-- ----------------------------------------------------------------------------
insert into public.message_threads (
  id, participant_a_id, participant_b_id, seeker_id, employer_id, job_id,
  premium_pinned, created_at, updated_at
)
select
  ('00000000-0000-0000-000c-' || lpad(row_number() over (order by a.created_at, a.id)::text, 12, '0'))::uuid,
  case when a.seeker_id::text < j.employer_id::text then a.seeker_id else j.employer_id end,
  case when a.seeker_id::text < j.employer_id::text then j.employer_id else a.seeker_id end,
  a.seeker_id, j.employer_id, a.job_id,
  true,
  now() - ((row_number() over (order by a.created_at, a.id) % 9) || ' days')::interval, now()
from public.applications a
join public.jobs j on j.id = a.job_id
where j.test_data_label = 'seed:focus-hero'
  and not a.is_external
order by a.created_at, a.id
limit 60
on conflict (seeker_id, employer_id, job_id) where job_id is not null do nothing;

insert into public.messages (thread_id, sender_id, body, created_at)
select
  mt.id,
  case when g.n % 2 = 1 then mt.seeker_id else mt.employer_id end,
  '[TEST DATA] Message ' || g.n || ' in hero thread.',
  mt.created_at + ((g.n * 2) || ' hours')::interval
from public.message_threads mt
join public.jobs j on j.id = mt.job_id
cross join generate_series(1, 4) as g(n)
where j.test_data_label = 'seed:focus-hero'
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- 6. Each hero seeker -> 40 applications into bulk jobs, every status.
-- ----------------------------------------------------------------------------
insert into public.applications (id, job_id, seeker_id, cover_letter, status, is_external, created_at, updated_at)
select
  ('00000000-0000-0000-000d-' || lpad((((h.e - 1) * 1000) + i)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0004-' || lpad(((((i * 6) + (h.e * 5)) % 180) + 1)::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0002-' || lpad(h.e::text, 12, '0'))::uuid,
  case when i % 5 = 0 then null else '[TEST DATA] Hero seeker cover letter.' end,
  (array['submitted','under_review','shortlisted','rejected','hired'])[((i - 1) % 5) + 1]::public.application_status,
  (i % 6 = 0),
  now() - ((i % 20) || ' days')::interval, now()
from generate_series(1, 2) as h(e)
cross join generate_series(1, 40) as g(i)
on conflict (job_id, seeker_id) do nothing;

-- Each hero seeker -> bookmarks.
insert into public.job_bookmarks (seeker_id, job_id, created_at)
select
  ('00000000-0000-0000-0002-' || lpad(h.e::text, 12, '0'))::uuid,
  ('00000000-0000-0000-0004-' || lpad(((((i * 11) + (h.e * 3)) % 180) + 1)::text, 12, '0'))::uuid,
  now() - ((i % 10) || ' days')::interval
from generate_series(1, 2) as h(e)
cross join generate_series(1, 18) as g(i)
on conflict do nothing;

-- Each hero seeker -> saved searches (varied filters).
insert into public.saved_searches (user_id, label, keyword, category, employment_type, location_mode, salary_min, created_at)
select
  ('00000000-0000-0000-0002-' || lpad(h.e::text, 12, '0'))::uuid,
  '[TEST] ' || (array['Remote engineering','Senior finance','Hybrid design','GCC sales','Immediate ops','High-salary tech'])[i],
  (array['Engineer','Analyst','Designer','Sales','Coordinator','Developer'])[i],
  (array['Engineering','Finance','Design','Sales','Operations','Data & Analytics'])[i],
  (array['full_time','full_time',null,'contract',null,'full_time'])[i],
  (array['remote',null,'hybrid',null,'on_site','remote'])[i],
  (array[12000,null,null,8000,null,15000])[i],
  now() - (i || ' days')::interval
from generate_series(1, 2) as h(e)
cross join generate_series(1, 6) as g(i)
on conflict do nothing;

-- Each hero seeker -> invites RECEIVED from bulk employers.
insert into public.job_invites (id, job_id, employer_id, seeker_id, message, status, created_at, updated_at)
select
  ('00000000-0000-0000-000e-' || lpad((((h.e - 1) * 1000) + i)::text, 12, '0'))::uuid,
  j.id, j.employer_id,
  ('00000000-0000-0000-0002-' || lpad(h.e::text, 12, '0'))::uuid,
  '[TEST DATA] You have been invited to apply.',
  (array['sent','accepted','declined'])[((i - 1) % 3) + 1],
  now() - ((i % 12) || ' days')::interval, now()
from generate_series(1, 2) as h(e)
cross join generate_series(1, 8) as g(i)
join public.jobs j on j.id = ('00000000-0000-0000-0004-' || lpad(((((i * 9) + (h.e * 4)) % 180) + 1)::text, 12, '0'))::uuid
on conflict (job_id, seeker_id) do nothing;

-- Each hero seeker -> extra work history variations.
insert into public.work_experience (profile_id, title, company, start_date, end_date, is_current, description)
select
  ('00000000-0000-0000-0002-' || lpad(h.e::text, 12, '0'))::uuid,
  (array['Senior Frontend Engineer','Team Lead','Product Consultant'])[i],
  '[TEST] ' || (array['Falcon Fintech','Gulf Cloud','Nexa Cyber'])[i],
  (current_date - ((900 * i) || ' days')::interval)::date,
  case when i = 1 then null else (current_date - ((300 * i) || ' days')::interval)::date end,
  (i = 1),
  '[TEST DATA] Extra work history variation.'
from generate_series(1, 2) as h(e)
cross join generate_series(1, 3) as g(i)
on conflict do nothing;

commit;

-- Optional: report how much focused data now exists per hero account.
select 'hero jobs (both employers)'   as bucket, count(*)::text as n from public.jobs where test_data_label = 'seed:focus-hero'
union all
select '  - employer-001 jobs',        count(*)::text from public.jobs where test_data_label = 'seed:focus-hero' and employer_id = '00000000-0000-0000-0001-000000000001'::uuid
union all
select '  - employer-002 jobs',        count(*)::text from public.jobs where test_data_label = 'seed:focus-hero' and employer_id = '00000000-0000-0000-0001-000000000002'::uuid
union all
select 'applicants -> hero jobs',      count(*)::text from public.applications a join public.jobs j on j.id = a.job_id where j.test_data_label = 'seed:focus-hero'
union all
select 'invites sent by hero emps',    count(*)::text from public.job_invites where employer_id in ('00000000-0000-0000-0001-000000000001'::uuid, '00000000-0000-0000-0001-000000000002'::uuid)
union all
select 'seeker-001 applications',      count(*)::text from public.applications where seeker_id = '00000000-0000-0000-0002-000000000001'::uuid
union all
select 'seeker-002 applications',      count(*)::text from public.applications where seeker_id = '00000000-0000-0000-0002-000000000002'::uuid
union all
select 'distinct job categories live', count(distinct category)::text from public.jobs where status = 'active';
