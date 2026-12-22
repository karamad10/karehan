-- A launch-size copy for the load test: 10,000 jobs (or -v jobs=1000), 20,000 job seekers,
-- 500 companies, 60,000 applications, 5,000 conversations. LOCAL ONLY: run.sh
-- refuses any database that isn't on this machine.
-- Triggers are off while loading (no emails, credits or alerts per row), so the
-- search text is built at the end by the same function the triggers use.
\set ON_ERROR_STOP on
\if :{?jobs}
\else
  \set jobs 10000
\endif
begin;
set local session_replication_role = replica;
set statement_timeout = 0;
set maintenance_work_mem = '256MB';
set max_parallel_maintenance_workers = 0; -- Docker's shared memory is too small for a parallel index build
select setseed(0.42);

create temp table w (kind text, i int, v text);
insert into w select 'title', o-1, t from unnest(array[
  'Accountant','Senior Accountant','Civil Engineer','Site Engineer','Sales Executive','Registered Nurse','Driver',
  'Software Developer','HR Officer','Marketing Specialist','Receptionist','Electrician','Chef','Project Manager',
  'Warehouse Supervisor','Graphic Designer','Customer Service Agent','Mechanical Engineer','Teacher','Security Guard']) with ordinality x(t,o);
insert into w select 'title_ar', o-1, t from unnest(array[
  'محاسب','محاسب أول','مهندس مدني','مهندس موقع','تنفيذي مبيعات','ممرض مسجل','سائق','مطور برمجيات','موظف موارد بشرية',
  'أخصائي تسويق','موظف استقبال','كهربائي','طاه','مدير مشروع','مشرف مستودع','مصمم جرافيك','موظف خدمة عملاء',
  'مهندس ميكانيكي','معلم','حارس أمن']) with ordinality x(t,o);
insert into w select 'city', o-1, t from unnest(array[
  'Dubai, UAE','Abu Dhabi, UAE','Sharjah, UAE','Riyadh, Saudi Arabia','Jeddah, Saudi Arabia','Doha, Qatar',
  'Kuwait City, Kuwait','Muscat, Oman','Manama, Bahrain','Amman, Jordan']) with ordinality x(t,o);
create temp table cats as select name, row_number() over (order by name) - 1 as i, count(*) over () as total from public.job_categories;

-- People. Ids are predictable so the k6 script can sign them in without a list:
-- 10ad0000-0000-4000-8000-<12 digits> for seekers, 10ad0000-0000-4000-9000-… for employers.
create temp table people as
  select ('10ad0000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid as id, i, 'job_seeker' as role from generate_series(1, 20000) i
  union all
  select ('10ad0000-0000-4000-9000-' || lpad(i::text, 12, '0'))::uuid, i, 'employer' from generate_series(1, 500) i;

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated',
       'load-' || p.role || '-' || p.i || '@load.test',
       pw.h, now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''
from people p, (select extensions.crypt('LoadTest!2026', extensions.gen_salt('bf', 10)) h) pw;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), p.id, p.id::text, 'email',
       jsonb_build_object('sub', p.id::text, 'email', 'load-' || p.role || '-' || p.i || '@load.test'), now(), now(), now()
from people p;

insert into public.profiles (id, role, email, full_name, status, onboarding_completed, last_active_at)
select id, role::public.user_role, 'load-' || role || '-' || i || '@load.test', 'Load ' || role || ' ' || i, 'active', true,
       now() - random() * interval '60 days'
from people;

insert into public.job_seeker_profiles (profile_id, location, headline, bio, nationality, gender, notice_period, visa_status,
    education_level, field_of_study, total_experience_years, desired_salary, desired_salary_currency, completeness_pct,
    date_of_birth)
select p.id, c.v, t.v, repeat('Experienced professional in the Gulf region. ', 8),
       (array['Jordan','India','Egypt','Philippines','Pakistan','Lebanon'])[1 + p.i % 6],
       (array['male','female'])[1 + p.i % 2]::public.gender,
       (array['immediate','1_month','2_months'])[1 + p.i % 3]::public.notice_period,
       (array['own_visa','needs_sponsorship','transferable'])[1 + p.i % 3]::public.visa_status,
       (array['diploma','bachelors','masters'])[1 + p.i % 3]::public.education_level,
       'Business', p.i % 20, 3000 + (p.i % 40) * 500, 'AED', 40 + p.i % 60, date '1970-01-01' + (p.i % 12000)
from people p
join w c on c.kind = 'city' and c.i = p.i % 10
join w t on t.kind = 'title' and t.i = p.i % 20
where p.role = 'job_seeker';
insert into public.job_seeker_skills (profile_id, skill_id)
select p.id, s.id from people p
join lateral (select id from (select id, row_number() over (order by id) n from public.skills) q where q.n % 44 in (p.i % 44, (p.i + 7) % 44, (p.i + 19) % 44)) s on true
where p.role = 'job_seeker';

insert into public.employer_profiles (profile_id, company_name, industry, size, hq_location, description, license_verified)
select p.id, 'Load Company ' || p.i, 'Construction', '51-200', c.v, repeat('A growing company in the Gulf. ', 10), p.i % 2 = 0
from people p join w c on c.kind = 'city' and c.i = p.i % 10 where p.role = 'employer';
insert into public.organizations (id) select id from people where role = 'employer';
insert into public.organization_members (organization_id, user_id, role) select id, id, 'owner' from people where role = 'employer';
insert into public.employer_credits (employer_id, credit_type, used, total, period_start, period_end)
select p.id, t, 0, 1000000, now(), now() + interval '30 days' from people p, (select distinct credit_type t from public.credit_plan_allowances) c
where p.role = 'employer' on conflict do nothing;

-- Jobs: 80% live, 10% expired, 10% closed. Real descriptions run ~1.5 KB, and
-- every live job carries a 1,024-number AI fingerprint.
drop index if exists public.jobs_embedding_idx;
insert into public.jobs (id, employer_id, title, title_ar, category, employment_type, location_mode, location_text, salary_min, salary_max,
    salary_currency, description, description_ar, application_deadline, status, is_featured, created_at, embedding)
select ('10ad0000-0000-4000-a000-' || lpad(n::text, 12, '0'))::uuid,
       ('10ad0000-0000-4000-9000-' || lpad((1 + n % 500)::text, 12, '0'))::uuid,
       t.v, a.v, cats.name,
       (array['full_time','full_time','part_time','contract'])[1 + n % 4]::public.employment_type,
       (array['on_site','on_site','remote','hybrid'])[1 + (n / 4) % 4]::public.location_mode,
       c.v, 3000 + (n % 30) * 500, 5000 + (n % 30) * 700, 'AED',
       repeat('You will work with a professional team on important projects and report to the manager. ', 16),
       repeat('ستعمل مع فريق محترف على مشاريع مهمة وترفع التقارير إلى المدير. ', 12),
       case when (n / 200) % 10 = 0 then current_date - 5 else current_date + 5 + n % 40 end,
       case when (n / 200) % 10 = 1 then 'closed' else 'active' end::public.job_status,
       n % 50 = 0, now() - (n * interval '4 minutes'),
       (select ('[' || string_agg(round((random() - 0.5)::numeric, 7)::text, ',') || ']')::extensions.vector(1024) from generate_series(1, 1024) g where n > 0)
from generate_series(1, :jobs) n
join w t on t.kind = 'title' and t.i = n % 20
join w a on a.kind = 'title_ar' and a.i = n % 20
join w c on c.kind = 'city' and c.i = (n / 20) % 10
join cats on cats.i = n % cats.total;
insert into public.job_skills (job_id, skill_id)
select ('10ad0000-0000-4000-a000-' || lpad(i::text, 12, '0'))::uuid, s.id
from generate_series(1, :jobs) i
join lateral (select id from (select id, row_number() over (order by id) n from public.skills) q where q.n % 44 in (i % 44, (i + 5) % 44, (i + 11) % 44, (i + 23) % 44)) s on true;
select count(private.refresh_job_search(id)) from public.jobs;

-- 3 applications per seeker; job 2 is the popular one with 1,500 extra applicants.
insert into public.applications (job_id, seeker_id, status, created_at)
select ('10ad0000-0000-4000-a000-' || lpad((1 + (i * 7 + k * 3331) % :jobs)::text, 12, '0'))::uuid,
       ('10ad0000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
       (array['submitted','submitted','under_review','shortlisted'])[1 + (i + k) % 4]::public.application_status,
       now() - random() * interval '30 days'
from generate_series(1, 20000) i, generate_series(0, 2) k on conflict do nothing;
insert into public.applications (job_id, seeker_id, created_at)
select '10ad0000-0000-4000-a000-000000000002', ('10ad0000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid, now()
from generate_series(3000, 4500) i on conflict do nothing;

insert into public.message_threads (id, participant_a_id, participant_b_id, seeker_id, employer_id, job_id, updated_at)
select ('10ad0000-0000-4000-b000-' || lpad(i::text, 12, '0'))::uuid, s, e, s, e, j, now() - i * interval '1 minute'
from (select i, ('10ad0000-0000-4000-8000-' || lpad((1 + (i - 1) % 1000)::text, 12, '0'))::uuid s,
             ('10ad0000-0000-4000-9000-' || lpad((1 + i % 500)::text, 12, '0'))::uuid e,
             ('10ad0000-0000-4000-a000-' || lpad((1 + (i - 1) % :jobs)::text, 12, '0'))::uuid j from generate_series(1, 5000) i) x
on conflict do nothing;
insert into public.messages (thread_id, sender_id, body, created_at)
select t.id, case when k % 2 = 0 then t.participant_a_id else t.participant_b_id end, 'Hello, is this job still open? Message ' || k,
       now() - k * interval '1 hour'
from public.message_threads t, generate_series(1, 20) k where t.id::text like '10ad0000-%';
insert into public.notifications (user_id, type, title, body, read, created_at)
select p.id, 'status_update', 'Your application was viewed', 'An employer looked at your application.', k > 2, now() - k * interval '1 day'
from people p, generate_series(1, 6) k;

create index jobs_embedding_idx on public.jobs using hnsw (embedding extensions.vector_cosine_ops);
commit;
analyze;
select (select count(*) from public.jobs) jobs, (select count(*) from public.job_seeker_profiles) seekers,
       (select count(*) from public.applications) applications, pg_size_pretty(pg_database_size(current_database())) size;
