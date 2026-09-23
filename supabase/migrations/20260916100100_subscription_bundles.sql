-- Recruitment subscription bundles: free | basic | premium.
--
-- Replaces the binary free/pro entitlement with the two-bundle model from the
-- bundle spec, keeping `free` as the unpaid entry tier.
--
-- ── Three things here are not obvious ──────────────────────────────────────
--
-- 1. THE TIER NO LONGER FOLLOWS FROM THE STATUS. With one paid price,
--    "active or trialing" was the same statement as "is Pro". With two paid
--    tiers the status only says the subscription is live; *which* tier was
--    bought comes from the Stripe price and is recorded on subscriptions.plan
--    by the webhook. public.effective_plan() is now the single authority and
--    packages/shared/src/plans.ts mirrors it.
--
-- 2. QUOTA PERIODS ARE PER TYPE. The spec meters CV search monthly but meters
--    job postings, CV views and outreach emails across the whole 12-month term.
--    credit_plan_allowances.period carries that, and quota_window() resolves it
--    against the subscription term rather than the calendar — a term that
--    starts on the 9th resets on the 9th, not the 1st.
--
-- 3. total IS NULLABLE AND null MEANS UNLIMITED. Premium has unlimited CV
--    search and CV summary views. A 0 total still means a hard zero (how free
--    is denied assessments). consume_credit() counts unlimited usage but never
--    refuses it, so the dashboard can still report it.

-- ── A. Subscription term ───────────────────────────────────────────────────
-- `current_period_end` is the Stripe *billing* period, which for monthly
-- installments is the next monthly charge, not the end of the commitment. The
-- 12-month term is its own thing: it anchors every annual quota window and is
-- what the dashboard must show as start/end date.
alter table public.subscriptions
  add column if not exists billing_mode text,
  add column if not exists term_start timestamptz,
  add column if not exists term_end timestamptz;

alter table public.subscriptions drop constraint if exists subscriptions_billing_mode_check;
alter table public.subscriptions add constraint subscriptions_billing_mode_check
  check (billing_mode is null or billing_mode in ('upfront', 'installments'));

-- Legacy tier name. Pro carried unlimited active jobs and featured listings, so
-- it lands on premium: mapping it to basic would silently strip capabilities
-- from accounts that already had them.
update public.subscriptions set plan = 'premium' where plan = 'pro';

alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan in ('free', 'basic', 'premium'));


-- ── B. Plan features ───────────────────────────────────────────────────────
-- A table rather than a CASE, for the same reason credit_plan_allowances is one:
-- changing what a tier includes should be a data change. This is the authority;
-- PLAN_LIMITS in packages/shared/src/plans.ts mirrors it for UI gating and must
-- never be trusted for enforcement.
create table if not exists public.plan_features (
  plan text primary key check (plan in ('free', 'basic', 'premium')),
  seats integer not null check (seats > 0),
  featured_listings boolean not null default false,
  featured_employer_badge boolean not null default false,
  ai_response_manager boolean not null default false,
  dedicated_account_manager boolean not null default false,
  max_active_jobs integer
);

insert into public.plan_features
  (plan, seats, featured_listings, featured_employer_badge, ai_response_manager, dedicated_account_manager, max_active_jobs)
values
  ('free',    1, false, false, false, false, 2),
  ('basic',   2, false, false, false, false, null),
  ('premium', 4, true,  true,  true,  true,  null)
on conflict (plan) do update set
  seats = excluded.seats,
  featured_listings = excluded.featured_listings,
  featured_employer_badge = excluded.featured_employer_badge,
  ai_response_manager = excluded.ai_response_manager,
  dedicated_account_manager = excluded.dedicated_account_manager,
  max_active_jobs = excluded.max_active_jobs;

grant select on public.plan_features to authenticated;
alter table public.plan_features enable row level security;
drop policy if exists "plan features readable" on public.plan_features;
create policy "plan features readable" on public.plan_features
  for select to authenticated using (true);


-- ── C. Allowances ──────────────────────────────────────────────────────────
alter table public.credit_plan_allowances drop constraint if exists credit_plan_allowances_plan_check;
alter table public.credit_plan_allowances drop constraint if exists credit_plan_allowances_credit_type_check;
alter table public.credit_plan_allowances drop constraint if exists credit_plan_allowances_total_check;
alter table public.credit_plan_allowances alter column total drop not null;
alter table public.credit_plan_allowances add column if not exists period text not null default 'month';

-- Clear BEFORE the new constraints go on. This is reference data that is
-- reseeded wholesale below, and every existing row is keyed to the retired
-- 'pro' tier — adding the plan check first fails against them.
delete from public.credit_plan_allowances;

alter table public.credit_plan_allowances add constraint credit_plan_allowances_plan_check
  check (plan in ('free', 'basic', 'premium'));
alter table public.credit_plan_allowances add constraint credit_plan_allowances_credit_type_check
  check (credit_type in ('job', 'cv_search', 'cv_view', 'cv_summary', 'outreach_email', 'ai', 'assessment'));
alter table public.credit_plan_allowances add constraint credit_plan_allowances_total_check
  check (total is null or total >= 0);
alter table public.credit_plan_allowances add constraint credit_plan_allowances_period_check
  check (period in ('month', 'year'));

-- ⚠ Numbers marked (spec) come from the bundle requirements document. The rest
--   are PLACEHOLDERS pending product/pricing sign-off — deliberately data, not
--   code, so changing them is an UPDATE. Open items called out by the spec
--   itself: Basic's CV-summary allowance ("limited", no number given) and
--   whether Basic includes AI at all (product decision: a small trial quota).
insert into public.credit_plan_allowances (plan, credit_type, total, period) values
  -- free: unchanged entry tier. `job` matches PLAN_LIMITS.free.maxActiveJobs.
  ('free',    'job',            2,    'year'),
  ('free',    'cv_search',      50,   'month'),
  ('free',    'cv_view',        20,   'year'),
  ('free',    'cv_summary',     10,   'month'),
  ('free',    'outreach_email', 50,   'year'),
  ('free',    'ai',             5,    'month'),
  ('free',    'assessment',     0,    'month'),
  -- basic
  ('basic',   'job',            25,   'year'),   -- spec 1.2
  ('basic',   'cv_search',      2000, 'month'),  -- spec 1.1
  ('basic',   'cv_view',        3000, 'year'),   -- spec 1.1
  ('basic',   'cv_summary',     200,  'month'),  -- spec 1.1 says "limited", no number
  ('basic',   'outreach_email', 7500, 'year'),   -- spec 1.3
  ('basic',   'ai',             25,   'month'),  -- small trial quota
  ('basic',   'assessment',     50,   'month'),
  -- premium. null = unlimited.
  ('premium', 'job',            50,    'year'),  -- spec 2.2
  ('premium', 'cv_search',      null,  'month'), -- spec 2.1 unlimited
  ('premium', 'cv_view',        6000,  'year'),  -- spec 2.1
  ('premium', 'cv_summary',     null,  'month'), -- spec 2.1 unlimited
  ('premium', 'outreach_email', 15000, 'year'),  -- spec 2.3
  ('premium', 'ai',             150,   'month'),
  ('premium', 'assessment',     200,   'month');


-- ── D. Balances ────────────────────────────────────────────────────────────
alter table public.employer_credits drop constraint if exists employer_credits_credit_type_check;
alter table public.employer_credits drop constraint if exists employer_credits_total_check;
alter table public.employer_credits alter column total drop not null;
alter table public.employer_credits add constraint employer_credits_credit_type_check
  check (credit_type in ('job', 'cv_search', 'cv_view', 'cv_summary', 'outreach_email', 'ai', 'assessment'));
alter table public.employer_credits add constraint employer_credits_total_check
  check (total is null or total >= 0);


-- ── E. Effective tier ──────────────────────────────────────────────────────
-- Mirrored by effectivePlan() in packages/shared/src/plans.ts. Keep in step.
create or replace function public.effective_plan(p_employer uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select case
      when s.status not in ('trialing', 'active') then 'free'
      when s.plan = 'pro' then 'premium'
      when s.plan in ('free', 'basic', 'premium') then s.plan
      else 'free'
    end
    from public.subscriptions s
    where s.employer_id = p_employer
  ), 'free');
$$;
grant execute on function public.effective_plan(uuid) to authenticated;


-- ── F. Quota windows ───────────────────────────────────────────────────────
-- Annual quotas run with the subscription term; monthly quotas step from the
-- term's anniversary day. Accounts with no term (free, or a lapsed
-- subscription) fall back to the calendar.
create or replace function public.quota_window(
  p_period text,
  p_term_start timestamptz,
  p_term_end timestamptz,
  out w_start timestamptz,
  out w_end timestamptz
)
language plpgsql
stable
as $$
declare
  v_months int;
begin
  if p_period = 'year' then
    if p_term_start is not null and p_term_end is not null
       and now() >= p_term_start and now() < p_term_end then
      w_start := p_term_start;
      w_end := p_term_end;
    else
      w_start := date_trunc('year', now());
      w_end := w_start + interval '1 year';
    end if;
  else
    if p_term_start is not null and now() >= p_term_start then
      v_months := (extract(year from age(now(), p_term_start))::int * 12)
                + extract(month from age(now(), p_term_start))::int;
      -- age() counts calendar months, which under-counts by one whenever the
      -- anchor day does not exist in the target month. A term starting 31 Jan
      -- steps to 28 Feb, but on 28 Feb age() still reads "28 days", so the
      -- window would expire a full day before the counter advanced and `used`
      -- would not reset. Walk forward until the next boundary is in the future.
      while p_term_start + make_interval(months => v_months + 1) <= now() loop
        v_months := v_months + 1;
      end loop;
      w_start := p_term_start + make_interval(months => v_months);
      w_end := p_term_start + make_interval(months => v_months + 1);
    else
      w_start := date_trunc('month', now());
      w_end := w_start + interval '1 month';
    end if;
  end if;
end;
$$;


-- ── G. Sync balances to the current tier ───────────────────────────────────
create or replace function public.sync_employer_credits_for(p_employer uuid)
returns setof public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_term_start timestamptz;
  v_term_end timestamptz;
  a record;
  w record;
begin
  v_plan := public.effective_plan(p_employer);
  select s.term_start, s.term_end into v_term_start, v_term_end
    from public.subscriptions s where s.employer_id = p_employer;

  for a in select * from public.credit_plan_allowances where plan = v_plan loop
    select * into w from public.quota_window(a.period, v_term_start, v_term_end);

    insert into public.employer_credits (employer_id, credit_type, used, total, period_start, period_end)
    values (p_employer, a.credit_type, 0, a.total, w.w_start, w.w_end)
    on conflict (employer_id, credit_type) do nothing;

    -- `used` resets only when the window actually moves. An upgrade inside the
    -- same term therefore raises the ceiling without wiping what was already
    -- spent, which is what "upgrade mid-cycle" has to mean.
    update public.employer_credits c
       set used = case when c.period_start is distinct from w.w_start then 0 else c.used end,
           period_start = w.w_start,
           period_end = w.w_end,
           total = a.total
     where c.employer_id = p_employer
       and c.credit_type = a.credit_type;
  end loop;

  return query select * from public.employer_credits where employer_id = p_employer;
end;
$$;
-- Callable only by the webhook (service role), so an upgrade realigns
-- allowances the moment Stripe confirms it rather than when the employer next
-- opens the app. Never exposed to clients: it takes an arbitrary employer id.
revoke execute on function public.sync_employer_credits_for(uuid) from public, anon, authenticated;
grant execute on function public.sync_employer_credits_for(uuid) to service_role;

-- Resolves the caller's ORGANIZATION, not their user id.
--
-- 20260829131000_org_scoped_writes.sql moved both credit functions off
-- auth.uid() for a reason that matters more now than it did then: "balances
-- belong to the organization, so every member draws from one pool". The bundles
-- sell 2 and 4 seats, so most callers are not the owner — resolving by
-- auth.uid() would give each colleague their own private allowance and the
-- quota being sold would mean nothing.
create or replace function public.sync_employer_credits()
returns setof public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := private.current_org();
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;
  return query select * from public.sync_employer_credits_for(v_org);
end;
$$;
revoke execute on function public.sync_employer_credits() from public, anon;
grant execute on function public.sync_employer_credits() to authenticated;


-- ── H. Spend ───────────────────────────────────────────────────────────────
create or replace function public.consume_credit(p_credit_type text, p_amount integer default 1)
returns public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := private.current_org();
  v_permission text;
  v_row public.employer_credits;
  v_before numeric;
  v_after numeric;
  v_threshold numeric;
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;
  if p_credit_type not in ('job', 'cv_search', 'cv_view', 'cv_summary', 'outreach_email', 'ai', 'assessment') then
    raise exception 'unknown credit type %', p_credit_type;
  end if;

  -- Spending a credit is an action, and actions are permissioned (carried over
  -- from 20260829131000): a viewer must not be able to burn the organization's
  -- balance. The three new types map onto the permission that already governs
  -- the action they meter — reading a CV or its summary is part of searching
  -- candidates, and reaching one is part of applications work.
  v_permission := case p_credit_type
    when 'ai'             then 'ai.use'
    when 'cv_search'      then 'candidates.search'
    when 'cv_view'        then 'candidates.search'
    when 'cv_summary'     then 'candidates.search'
    when 'outreach_email' then 'candidates.search'
    when 'assessment'     then 'assessments.manage'
    when 'job'            then 'jobs.create'
  end;
  if v_permission is not null and not private.has_org_permission(v_org, v_permission) then
    raise exception 'not allowed to spend % credits', p_credit_type using errcode = '42501';
  end if;

  perform public.sync_employer_credits_for(v_org);

  select * into v_row
  from public.employer_credits
  where employer_id = v_org and credit_type = p_credit_type
  for update;

  if not found then
    raise exception 'no % credit balance', p_credit_type;
  end if;

  -- null total = unlimited: recorded for reporting, never refused.
  if v_row.total is not null and v_row.used + p_amount > v_row.total then
    raise exception 'insufficient % credits (% of % used)',
      p_credit_type, v_row.used, v_row.total
      using errcode = 'check_violation';
  end if;

  v_before := case when v_row.total is null or v_row.total <= 0
                   then 0 else least(1, v_row.used::numeric / v_row.total) end;

  update public.employer_credits
     set used = used + p_amount
   where employer_id = v_org and credit_type = p_credit_type
  returning * into v_row;

  -- Warn once, at the highest threshold newly crossed, so a spend that jumps
  -- from 70% straight past 100% notifies about being out, not about being low.
  -- Mirrors crossedThreshold() in packages/shared/src/credits.ts.
  if v_row.total is not null and v_row.total > 0 then
    v_after := least(1, v_row.used::numeric / v_row.total);
    v_threshold := case
      when v_before < 1 and v_after >= 1 then 1
      when v_before < 0.8 and v_after >= 0.8 then 0.8
      else null
    end;
    if v_threshold is not null then
      -- Addressed to the organization's owner, not to whichever member happened
      -- to spend the last credit: organizations.id IS the owner's profile id
      -- (20260829130000), and running out of allowance is the account holder's
      -- problem to act on, not the recruiter's.
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_org,
        'quota_warning',
        case when v_threshold = 1 then 'Allowance used up' else 'Allowance running low' end,
        case when v_threshold = 1
          then format('You have used all %s of your %s for this period.',
                      v_row.total, replace(p_credit_type, '_', ' '))
          else format('You have used %s%% of your %s for this period.',
                      round(v_after * 100), replace(p_credit_type, '_', ' '))
        end,
        jsonb_build_object(
          'credit_type', p_credit_type,
          'used', v_row.used,
          'total', v_row.total,
          'threshold', v_threshold
        )
      );
    end if;
  end if;

  return v_row;
end;
$$;
revoke execute on function public.consume_credit(text, integer) from public, anon;
grant execute on function public.consume_credit(text, integer) to authenticated;


-- ── I. Seat cap ────────────────────────────────────────────────────────────
-- organizations.id IS the employer_id (see 20260829130000_organizations.sql),
-- so the org's tier is just its own subscription.
create or replace function public.enforce_seat_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_limit int;
  v_count int;
begin
  v_plan := public.effective_plan(new.organization_id);
  select seats into v_limit from public.plan_features where plan = v_plan;
  v_limit := coalesce(v_limit, 1);

  select count(*) into v_count
    from public.organization_members
   where organization_id = new.organization_id
     and user_id <> new.user_id;

  if v_count + 1 > v_limit then
    raise exception 'The % plan includes % user login(s); this organization already has %',
      v_plan, v_limit, v_count
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists organization_members_enforce_seat_limit on public.organization_members;
create trigger organization_members_enforce_seat_limit
  before insert on public.organization_members
  for each row execute function public.enforce_seat_limit();


-- ── J. Job limits, re-pointed at the tier table ────────────────────────────
create or replace function public.enforce_job_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_featured_allowed boolean;
  v_max_active int;
  v_active_count int;
begin
  v_plan := public.effective_plan(new.employer_id);
  select featured_listings, max_active_jobs
    into v_featured_allowed, v_max_active
    from public.plan_features where plan = v_plan;

  -- Only refuse a job that is *becoming* featured. 20260604085644 fixed this
  -- once already: raising on every save of an already-featured job means an
  -- employer who drops to a lower tier cannot edit that listing at all —
  -- not even to close it. Turning the flag on is the privileged act.
  if new.is_featured
     and (tg_op = 'INSERT' or not coalesce(old.is_featured, false))
     and not coalesce(v_featured_allowed, false) then
    raise exception 'Featured listings require a Premium subscription';
  end if;

  if v_max_active is not null and new.status = 'active' then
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
