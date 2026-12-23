-- Company packages: Starter, Professional, Business.
--
-- These replace Basic and Premium as what a company can BUY. The two old plans
-- stay in the tables on purpose: accounts already on them keep exactly what
-- they have, and an app version that predates this still knows its own plan.
--
-- Unlike the old bundles there is no 12-month contract on monthly billing:
--   monthly  billing_mode null, no term, cancel at the end of any month
--   yearly   billing_mode 'upfront', the year paid for is the term
--
-- Every number is data. Changing a limit later is an UPDATE, not a release.
-- Keep in step with PLAN_LIMITS in packages/shared/src/plans.ts.

-- ── A. The plan names ──────────────────────────────────────────────────────
alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan in ('free', 'starter', 'professional', 'business', 'basic', 'premium',
                  'solo_starter', 'solo_growth', 'solo_pro'));

alter table public.plan_features drop constraint if exists plan_features_plan_check;
alter table public.plan_features add constraint plan_features_plan_check
  check (plan in ('free', 'starter', 'professional', 'business', 'basic', 'premium',
                  'solo_starter', 'solo_growth', 'solo_pro'));

alter table public.credit_plan_allowances drop constraint if exists credit_plan_allowances_plan_check;
alter table public.credit_plan_allowances add constraint credit_plan_allowances_plan_check
  check (plan in ('free', 'starter', 'professional', 'business', 'basic', 'premium',
                  'solo_starter', 'solo_growth', 'solo_pro'));

-- ── B. What each package includes ──────────────────────────────────────────
-- Featured listings, the employer badge, the AI response manager and an account
-- manager are not part of any package. The response manager in particular runs
-- AI per application without a monthly limit, so it cannot be included as is.
insert into public.plan_features
  (plan, seats, featured_listings, featured_employer_badge, ai_response_manager,
   dedicated_account_manager, max_active_jobs, can_post_jobs, rollover_months)
values
  ('starter',      1, false, false, false, false, 3,  true, 0),
  ('professional', 3, false, false, false, false, 10, true, 0),
  ('business',     5, false, false, false, false, 25, true, 0)
on conflict (plan) do update set
  seats = excluded.seats,
  featured_listings = excluded.featured_listings,
  featured_employer_badge = excluded.featured_employer_badge,
  ai_response_manager = excluded.ai_response_manager,
  dedicated_account_manager = excluded.dedicated_account_manager,
  max_active_jobs = excluded.max_active_jobs,
  can_post_jobs = excluded.can_post_jobs,
  rollover_months = excluded.rollover_months;

-- ── C. Allowances ──────────────────────────────────────────────────────────
-- A null job total: paid packages are limited by how many vacancies are active
-- at the same time, not by how many are posted in a year.
insert into public.credit_plan_allowances (plan, credit_type, total, period) values
  ('starter',      'job',            null, 'year'),
  ('starter',      'cv_search',      200,  'month'),
  ('starter',      'cv_summary',     30,   'month'),
  ('starter',      'cv_view',        30,   'month'),
  ('starter',      'outreach_email', 100,  'month'),
  ('starter',      'ai',             25,   'month'),
  ('starter',      'assessment',     5,    'month'),

  ('professional', 'job',            null, 'year'),
  ('professional', 'cv_search',      1000, 'month'),
  ('professional', 'cv_summary',     100,  'month'),
  ('professional', 'cv_view',        100,  'month'),
  ('professional', 'outreach_email', 300,  'month'),
  ('professional', 'ai',             75,   'month'),
  ('professional', 'assessment',     20,   'month'),

  ('business',     'job',            null, 'year'),
  ('business',     'cv_search',      null, 'month'),
  ('business',     'cv_summary',     300,  'month'),
  ('business',     'cv_view',        300,  'month'),
  ('business',     'outreach_email', 750,  'month'),
  ('business',     'ai',             150,  'month'),
  ('business',     'assessment',     50,   'month')
on conflict (plan, credit_type) do update set
  total = excluded.total,
  period = excluded.period;

-- Free: 2 vacancies at a time was in practice 2 in a whole year.
update public.credit_plan_allowances set total = 12 where plan = 'free' and credit_type = 'job';

-- ── D. The vacancy limit applies when a vacancy goes live ──────────────────
-- It used to be checked on every save of an active vacancy, so an employer over
-- the limit (after a lapsed payment, say) could not even fix a typo in one.
create or replace function public.enforce_job_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_featured_allowed boolean;
  v_can_post boolean;
  v_max_active int;
  v_active_count int;
begin
  v_plan := public.effective_plan(new.employer_id);
  select featured_listings, max_active_jobs, can_post_jobs
    into v_featured_allowed, v_max_active, v_can_post
    from public.plan_features where plan = v_plan;

  if tg_op = 'INSERT' and not coalesce(v_can_post, true) then
    raise exception 'Posting jobs requires a company account. Your plan covers candidate search only.'
      using errcode = 'check_violation';
  end if;

  -- Only refuse a job that is *becoming* featured: an employer who drops to a
  -- lower tier must still be able to edit or close a listing.
  if new.is_featured
     and (tg_op = 'INSERT' or not coalesce(old.is_featured, false))
     and not coalesce(v_featured_allowed, false) then
    raise exception 'Featured listings require a Premium subscription';
  end if;

  if v_max_active is not null and new.status = 'active'
     and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    select count(*) into v_active_count
      from public.jobs
     where employer_id = new.employer_id and status = 'active' and id <> new.id;
    if v_active_count >= v_max_active then
      raise exception 'The % plan allows up to % active jobs', v_plan, v_max_active;
    end if;
  end if;

  return new;
end;
$$;
