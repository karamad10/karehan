-- Individual / freelance recruiter subscription
-- (docs/specs/freelance-recruiter-subscription.md).
--
-- ── The decision this migration encodes ────────────────────────────────────
-- An individual recruiter is an employer account with ONE member, not a new
-- role. Every entitlement path in this database — consume_credit(),
-- sync_employer_credits(), and every employer RLS policy — resolves
-- private.current_org() and refuses a caller who belongs to no organization. A
-- genuinely org-less account type would have needed a parallel copy of all of
-- it. Reusing the organization gives the solo tier credits, quota windows,
-- 80/100% warnings, the Stripe webhook and RLS for free, and makes "convert to
-- a company account later, carrying history over" a one-row update rather than
-- a migration between two models.
--
-- What actually distinguishes the tier is therefore data, not structure:
--   employer_profiles.account_kind = 'individual'
--   plan_features.can_post_jobs    = false
--   plan_features.rollover_months  = 1 on Growth and Pro
--   monthly billing, and downgrades allowed mid-cycle
--
-- ⚠ Every number below is a PLACEHOLDER pending pricing sign-off, and lives in
--   a table precisely so changing it is an UPDATE rather than a deploy.

-- ── A. Account kind ────────────────────────────────────────────────────────
alter table public.employer_profiles
  add column if not exists account_kind text not null default 'company';

alter table public.employer_profiles drop constraint if exists employer_profiles_account_kind_check;
alter table public.employer_profiles add constraint employer_profiles_account_kind_check
  check (account_kind in ('company', 'individual'));

-- Optional, per the spec: "an optional business or trade license field rather
-- than a mandatory company registration". Free text; nothing verifies it yet
-- and `license_verified` stays the admin-controlled flag it already was.
alter table public.employer_profiles
  add column if not exists trade_license_no text;


-- ── B. The three solo tiers ────────────────────────────────────────────────
alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan in ('free', 'basic', 'premium', 'solo_starter', 'solo_growth', 'solo_pro'));

alter table public.plan_features drop constraint if exists plan_features_plan_check;
alter table public.plan_features add constraint plan_features_plan_check
  check (plan in ('free', 'basic', 'premium', 'solo_starter', 'solo_growth', 'solo_pro'));

alter table public.plan_features
  add column if not exists can_post_jobs boolean not null default true,
  add column if not exists rollover_months integer not null default 0;

alter table public.plan_features drop constraint if exists plan_features_rollover_check;
alter table public.plan_features add constraint plan_features_rollover_check
  check (rollover_months >= 0 and rollover_months <= 12);

insert into public.plan_features
  (plan, seats, featured_listings, featured_employer_badge, ai_response_manager,
   dedicated_account_manager, max_active_jobs, can_post_jobs, rollover_months)
values
  -- Search-and-unlock only: max_active_jobs 0 AND can_post_jobs false. The
  -- second is what the user is told; the first is the belt to its braces.
  ('solo_starter', 1, false, false, false, false, 0, false, 0),
  ('solo_growth',  1, false, false, false, false, 0, false, 1),
  ('solo_pro',     1, false, false, false, false, 0, false, 1)
on conflict (plan) do update set
  seats = excluded.seats,
  featured_listings = excluded.featured_listings,
  featured_employer_badge = excluded.featured_employer_badge,
  ai_response_manager = excluded.ai_response_manager,
  dedicated_account_manager = excluded.dedicated_account_manager,
  max_active_jobs = excluded.max_active_jobs,
  can_post_jobs = excluded.can_post_jobs,
  rollover_months = excluded.rollover_months;


-- ── B2. The tier whitelist that decides entitlement ────────────────────────
-- public.effective_plan() carried a hardcoded list of tier names and mapped
-- everything else to 'free'. Adding three tiers above without this would have
-- meant every paying solo subscriber resolving to the free plan: no allowances,
-- no search, and a subscription they were being charged for. Caught by
-- supabase/tests/solo-tier.integration.test.ts.
--
-- It now asks plan_features, which IS the authority for what a tier includes,
-- so the next tier is a row rather than a second place to remember.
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
      -- Pre-bundle tier name. It maps to premium, not basic: pro carried
      -- unlimited active jobs and featured listings, and taking those from an
      -- account that already had them would be a downgrade.
      when s.plan = 'pro' then 'premium'
      when exists (select 1 from public.plan_features f where f.plan = s.plan) then s.plan
      else 'free'
    end
    from public.subscriptions s
    where s.employer_id = p_employer
  ), 'free');
$$;
grant execute on function public.effective_plan(uuid) to authenticated;


-- ── C. Solo allowances ─────────────────────────────────────────────────────
alter table public.credit_plan_allowances drop constraint if exists credit_plan_allowances_plan_check;
alter table public.credit_plan_allowances add constraint credit_plan_allowances_plan_check
  check (plan in ('free', 'basic', 'premium', 'solo_starter', 'solo_growth', 'solo_pro'));

-- Mapping from the freelance spec's three meters onto the existing types:
--   "AI searches"       -> cv_search   (the spec's search IS the AI search)
--   "candidate unlocks" -> cv_summary  (see 20260921100100: unlocking a
--                                       candidate is what a summary view is)
--   "CV downloads"      -> cv_view     (charged by the cv-access function)
-- Everything a solo tier does not include is a hard 0, which consume_credit
-- refuses — as opposed to null, which means unlimited.
insert into public.credit_plan_allowances (plan, credit_type, total, period) values
  ('solo_starter', 'job',            0,    'year'),
  ('solo_starter', 'cv_search',      20,   'month'),
  ('solo_starter', 'cv_summary',     15,   'month'),
  ('solo_starter', 'cv_view',        15,   'month'),
  ('solo_starter', 'outreach_email', 100,  'month'),
  ('solo_starter', 'ai',             20,   'month'),
  ('solo_starter', 'assessment',     0,    'month'),

  ('solo_growth',  'job',            0,    'year'),
  ('solo_growth',  'cv_search',      60,   'month'),
  ('solo_growth',  'cv_summary',     50,   'month'),
  ('solo_growth',  'cv_view',        50,   'month'),
  ('solo_growth',  'outreach_email', 300,  'month'),
  ('solo_growth',  'ai',             60,   'month'),
  ('solo_growth',  'assessment',     0,    'month'),

  ('solo_pro',     'job',            0,    'year'),
  ('solo_pro',     'cv_search',      null, 'month'),  -- spec: unlimited
  ('solo_pro',     'cv_summary',     150,  'month'),
  ('solo_pro',     'cv_view',        150,  'month'),
  ('solo_pro',     'outreach_email', 750,  'month'),
  ('solo_pro',     'ai',             150,  'month'),
  ('solo_pro',     'assessment',     0,    'month')
on conflict (plan, credit_type) do update set
  total = excluded.total,
  period = excluded.period;


-- ── D. Rollover and top-ups on the balance ─────────────────────────────────
-- `total` is the plan's allowance for THIS window. Two things sit beside it:
--
--   carried    unused allowance the plan lets you keep when the window moves
--              (Growth and Pro: one month). Recomputed on every roll.
--   purchased  pay-as-you-go top-ups. Deliberately NOT reset by a roll — a
--              recruiter bought those outright, and expiring them silently at
--              the month boundary would be taking back something paid for.
alter table public.employer_credits
  add column if not exists carried integer not null default 0,
  add column if not exists purchased integer not null default 0;

alter table public.employer_credits drop constraint if exists employer_credits_carried_check;
alter table public.employer_credits add constraint employer_credits_carried_check
  check (carried >= 0 and purchased >= 0);

-- The number a spend is actually measured against. null (unlimited) stays null:
-- adding to unlimited is meaningless, and a top-up on an unlimited balance is
-- simply never consulted.
create or replace function public.credit_ceiling(
  p_total integer,
  p_carried integer,
  p_purchased integer
)
returns integer
language sql
immutable
as $$
  select case when p_total is null then null
              else p_total + coalesce(p_carried, 0) + coalesce(p_purchased, 0) end;
$$;


-- ── E. Sync, now with rollover ─────────────────────────────────────────────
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
  v_rollover int;
  a record;
  w record;
begin
  v_plan := public.effective_plan(p_employer);
  select s.term_start, s.term_end into v_term_start, v_term_end
    from public.subscriptions s where s.employer_id = p_employer;
  select coalesce(rollover_months, 0) into v_rollover
    from public.plan_features where plan = v_plan;
  v_rollover := coalesce(v_rollover, 0);

  for a in select * from public.credit_plan_allowances where plan = v_plan loop
    select * into w from public.quota_window(a.period, v_term_start, v_term_end);

    insert into public.employer_credits (employer_id, credit_type, used, total, period_start, period_end)
    values (p_employer, a.credit_type, 0, a.total, w.w_start, w.w_end)
    on conflict (employer_id, credit_type) do nothing;

    -- `used` resets only when the window actually moves. An upgrade inside the
    -- same term therefore raises the ceiling without wiping what was already
    -- spent, which is what "upgrade mid-cycle" has to mean.
    --
    -- On a roll, a plan with rollover carries whatever was left of THIS
    -- window's allowance (plan total + what was already carried in) into the
    -- next one, capped at one window's worth so an idle account cannot stack
    -- months indefinitely. `purchased` is untouched by any of this.
    update public.employer_credits c
       set carried = case
             when c.period_start is distinct from w.w_start and v_rollover > 0 and a.total is not null
               then least(
                 greatest(coalesce(c.total, 0) + c.carried - c.used, 0),
                 a.total * v_rollover
               )
             when c.period_start is distinct from w.w_start then 0
             else c.carried
           end,
           used = case when c.period_start is distinct from w.w_start then 0 else c.used end,
           period_start = w.w_start,
           period_end = w.w_end,
           total = a.total
     where c.employer_id = p_employer
       and c.credit_type = a.credit_type;
  end loop;

  return query select * from public.employer_credits where employer_id = p_employer;
end;
$$;
revoke execute on function public.sync_employer_credits_for(uuid) from public, anon, authenticated;
grant execute on function public.sync_employer_credits_for(uuid) to service_role;


-- ── F. Spend, measured against the ceiling ─────────────────────────────────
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
  v_ceiling integer;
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

  -- Rolled-over and purchased credits are spendable, so they are part of what
  -- a spend is checked against — and of what the 80%/100% warnings measure.
  v_ceiling := public.credit_ceiling(v_row.total, v_row.carried, v_row.purchased);

  -- null ceiling = unlimited: recorded for reporting, never refused.
  if v_ceiling is not null and v_row.used + p_amount > v_ceiling then
    raise exception 'insufficient % credits (% of % used)',
      p_credit_type, v_row.used, v_ceiling
      using errcode = 'check_violation';
  end if;

  v_before := case when v_ceiling is null or v_ceiling <= 0
                   then 0 else least(1, v_row.used::numeric / v_ceiling) end;

  update public.employer_credits
     set used = used + p_amount
   where employer_id = v_org and credit_type = p_credit_type
  returning * into v_row;

  if v_ceiling is not null and v_ceiling > 0 then
    v_after := least(1, v_row.used::numeric / v_ceiling);
    v_threshold := case
      when v_before < 1 and v_after >= 1 then 1
      when v_before < 0.8 and v_after >= 0.8 then 0.8
      else null
    end;
    if v_threshold is not null then
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_org,
        'quota_warning',
        case when v_threshold = 1 then 'Allowance used up' else 'Allowance running low' end,
        case when v_threshold = 1
          then format('You have used all %s of your %s for this period.',
                      v_ceiling, replace(p_credit_type, '_', ' '))
          else format('You have used %s%% of your %s for this period.',
                      round(v_after * 100), replace(p_credit_type, '_', ' '))
        end,
        jsonb_build_object(
          'credit_type', p_credit_type,
          'used', v_row.used,
          'total', v_ceiling,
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


-- ── G. Job posting is a company capability ─────────────────────────────────
-- Without this a solo account hits `max_active_jobs = 0` and is told "the
-- solo_growth plan allows up to 0 active jobs", which reads as a full quota
-- rather than as a tier that does not include posting at all.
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


-- ── H. Growing into a company ──────────────────────────────────────────────
-- "Can request to convert/upgrade to a Company account later if the recruiter
-- grows into an agency, carrying their history over." Because a solo account is
-- already an organization, that is exactly this: flip the kind, and the next
-- subscription they buy is a company bundle. Jobs, credits, threads, invites
-- and history are all keyed on the organization and are untouched.
create or replace function public.convert_to_company_account(p_company_name text)
returns void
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
  if not private.has_org_permission(v_org, 'org.manage_billing') then
    raise exception 'only an owner or admin can convert the account' using errcode = '42501';
  end if;
  if coalesce(btrim(p_company_name), '') = '' then
    raise exception 'a company name is required';
  end if;

  update public.employer_profiles
     set account_kind = 'company',
         company_name = btrim(p_company_name)
   where profile_id = v_org;

  -- The solo subscription is NOT cancelled here: it keeps running until they
  -- buy a bundle or end it, so converting never silently drops their access.
end;
$$;
revoke execute on function public.convert_to_company_account(text) from public, anon;
grant execute on function public.convert_to_company_account(text) to authenticated;


-- ── I. Sign-up carries the account kind ────────────────────────────────────
-- The role picker offers "For Recruiters" beside "For Employers"; both create an
-- employer account, and this is what distinguishes them from the first row
-- written. Anything else (an OAuth sign-up, an older client) falls back to
-- 'company', which is what every existing account already is.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  chosen_role public.user_role;
  chosen_kind text;
begin
  chosen_role := coalesce(
    nullif(new.raw_user_meta_data->>'role', '')::public.user_role,
    'job_seeker'
  );
  chosen_kind := case
    when new.raw_user_meta_data->>'account_kind' = 'individual' then 'individual'
    else 'company'
  end;

  insert into public.profiles (id, role, email, full_name)
  values (new.id, chosen_role, new.email, new.raw_user_meta_data->>'full_name');

  if chosen_role = 'employer' then
    insert into public.employer_profiles (profile_id, account_kind)
    values (new.id, chosen_kind);
  else
    insert into public.job_seeker_profiles (profile_id) values (new.id);
  end if;

  return new;
end; $$;

/**
 * Switch an existing employer account between company and individual.
 *
 * Needed because the kind decides which products are even shown, and an
 * account created before this migration — or through OAuth, which carries no
 * metadata — has no way to say it is a one-person operation.
 *
 * Refused while a subscription from the other family is live: the tiers are
 * different products, and flipping the kind underneath a running bundle would
 * leave the account on a plan it is not allowed to be on.
 */
create or replace function public.set_account_kind(p_kind text, p_trade_license text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := private.current_org();
  v_plan text;
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;
  if not private.has_org_permission(v_org, 'org.manage_billing') then
    raise exception 'only an owner or admin can change the account type' using errcode = '42501';
  end if;
  if p_kind not in ('company', 'individual') then
    raise exception 'unknown account kind %', p_kind;
  end if;

  v_plan := public.effective_plan(v_org);
  if p_kind = 'individual' and v_plan in ('basic', 'premium') then
    raise exception 'End your company subscription before switching to an individual account'
      using errcode = 'check_violation';
  end if;
  if p_kind = 'company' and v_plan in ('solo_starter', 'solo_growth', 'solo_pro') then
    raise exception 'End your individual subscription before switching to a company account'
      using errcode = 'check_violation';
  end if;

  update public.employer_profiles
     set account_kind = p_kind,
         trade_license_no = coalesce(nullif(btrim(p_trade_license), ''), trade_license_no)
   where profile_id = v_org;
end;
$$;
revoke execute on function public.set_account_kind(text, text) from public, anon;
grant execute on function public.set_account_kind(text, text) to authenticated;
