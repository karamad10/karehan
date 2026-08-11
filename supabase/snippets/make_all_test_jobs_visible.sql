begin;

-- Bypass the moderation guard (reverts hidden_by_admin on UPDATE) and the
-- plan-limit trigger (blocks free-plan employers from going active) just for
-- this maintenance update, then re-enable. Mirrors the base seed's approach.
alter table public.jobs disable trigger jobs_guard_moderation;
alter table public.jobs disable trigger jobs_enforce_plan_limits;

update public.jobs
set status = 'active',
    hidden_by_admin = false,
    moderation_reason = null,
    application_deadline = current_date + interval '60 days',
    test_data_expires_at = now() + interval '60 days',
    updated_at = now()
where is_test_data = true;

alter table public.jobs enable trigger jobs_enforce_plan_limits;
alter table public.jobs enable trigger jobs_guard_moderation;

-- Keep the accounts alive for the same 60-day window.
update public.profiles
set test_data_expires_at = now() + interval '60 days'
where is_test_data = true;

commit;

select
  count(*) filter (where status = 'active' and hidden_by_admin = false) as visible_jobs,
  count(*) as total_test_jobs,
  min(test_data_expires_at)::date as expires
from public.jobs
where is_test_data = true;
