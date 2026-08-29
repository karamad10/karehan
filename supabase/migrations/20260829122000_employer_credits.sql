-- Subscription & Credits (docs/specs/employer-mobile-app.md, Section 8).
--
-- The app previously had NO concept of credits: entitlement was the binary
-- free/pro Stripe status in `public.subscriptions` (see packages/shared/plans.ts).
-- The spec's signature module needs four metered balances per employer, each
-- rendered as a `used / total` dial gauge.
--
-- ⚠ ALLOWANCE NUMBERS BELOW ARE PLACEHOLDERS AND NEED PRODUCT/PRICING SIGN-OFF.
--   They are seeded into `credit_plan_allowances` (a table, not code) precisely
--   so that changing them is a data change. The free-tier job allowance is the
--   only one anchored to something real: it matches PLAN_LIMITS.free.maxActiveJobs
--   (2) already enforced in the app. The rest are extrapolated from the spec's
--   illustrative sample values (12/20, 450/1000, 85/100, 120/200).

create table if not exists public.credit_plan_allowances (
  plan text not null check (plan in ('free', 'pro')),
  credit_type text not null check (credit_type in ('job', 'cv_search', 'ai', 'assessment')),
  total integer not null check (total >= 0),
  primary key (plan, credit_type)
);

insert into public.credit_plan_allowances (plan, credit_type, total) values
  ('free', 'job',         2),
  ('free', 'cv_search',   50),
  ('free', 'ai',          10),
  ('free', 'assessment',  0),
  ('pro',  'job',         20),
  ('pro',  'cv_search',   1000),
  ('pro',  'ai',          100),
  ('pro',  'assessment',  200)
on conflict (plan, credit_type) do nothing;

grant select on public.credit_plan_allowances to authenticated;
alter table public.credit_plan_allowances enable row level security;
drop policy if exists "allowances readable" on public.credit_plan_allowances;
create policy "allowances readable" on public.credit_plan_allowances
  for select to authenticated using (true);


create table if not exists public.employer_credits (
  employer_id uuid not null references public.profiles(id) on delete cascade,
  credit_type text not null check (credit_type in ('job', 'cv_search', 'ai', 'assessment')),
  used integer not null default 0 check (used >= 0),
  total integer not null default 0 check (total >= 0),
  period_start timestamptz not null default date_trunc('month', now()),
  period_end timestamptz not null default (date_trunc('month', now()) + interval '1 month'),
  updated_at timestamptz not null default now(),
  primary key (employer_id, credit_type)
);

drop trigger if exists employer_credits_set_updated_at on public.employer_credits;
create trigger employer_credits_set_updated_at
  before update on public.employer_credits
  for each row execute function public.set_updated_at();

-- Read-only to clients. Balances change ONLY through consume_credit() below,
-- so a compromised client cannot grant itself credits by writing the row.
grant select on public.employer_credits to authenticated;
alter table public.employer_credits enable row level security;

drop policy if exists "employer reads own credits" on public.employer_credits;
create policy "employer reads own credits" on public.employer_credits
  for select to authenticated
  using (employer_id = (select auth.uid()));


-- ── Sync balances to the caller's current plan ─────────────────────────────
-- Creates missing rows, rolls the period over when it has elapsed (resetting
-- `used`), and re-points `total` at the current plan's allowance so an upgrade
-- or downgrade takes effect immediately. Returns the caller's four rows.
create or replace function public.sync_employer_credits()
returns setof public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid  uuid := (select auth.uid());
  v_plan text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Mirrors packages/shared/src/plans.ts effectivePlan(): pro iff trialing/active.
  select case when s.status in ('trialing', 'active') then 'pro' else 'free' end
    into v_plan
  from public.subscriptions s
  where s.employer_id = v_uid;
  v_plan := coalesce(v_plan, 'free');

  insert into public.employer_credits (employer_id, credit_type, used, total)
  select v_uid, a.credit_type, 0, a.total
  from public.credit_plan_allowances a
  where a.plan = v_plan
  on conflict (employer_id, credit_type) do nothing;

  -- Period rollover: zero `used` once the window has closed.
  update public.employer_credits c
     set used = 0,
         period_start = date_trunc('month', now()),
         period_end = date_trunc('month', now()) + interval '1 month'
   where c.employer_id = v_uid
     and c.period_end <= now();

  -- Keep totals aligned with the live plan.
  update public.employer_credits c
     set total = a.total
    from public.credit_plan_allowances a
   where c.employer_id = v_uid
     and a.plan = v_plan
     and a.credit_type = c.credit_type
     and c.total <> a.total;

  return query
    select * from public.employer_credits where employer_id = v_uid;
end;
$$;
revoke execute on function public.sync_employer_credits() from public, anon;
grant execute on function public.sync_employer_credits() to authenticated;


-- ── Spend credits atomically ───────────────────────────────────────────────
-- Raises when the balance is insufficient so callers fail closed rather than
-- silently going negative. `for update` serializes concurrent spends.
create or replace function public.consume_credit(p_credit_type text, p_amount integer default 1)
returns public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.employer_credits;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;
  if p_credit_type not in ('job', 'cv_search', 'ai', 'assessment') then
    raise exception 'unknown credit type %', p_credit_type;
  end if;

  perform public.sync_employer_credits();

  select * into v_row
  from public.employer_credits
  where employer_id = v_uid and credit_type = p_credit_type
  for update;

  if not found then
    raise exception 'no % credit balance', p_credit_type;
  end if;

  if v_row.used + p_amount > v_row.total then
    raise exception 'insufficient % credits (% of % used)',
      p_credit_type, v_row.used, v_row.total
      using errcode = 'check_violation';
  end if;

  update public.employer_credits
     set used = used + p_amount
   where employer_id = v_uid and credit_type = p_credit_type
  returning * into v_row;

  return v_row;
end;
$$;
revoke execute on function public.consume_credit(text, integer) from public, anon;
grant execute on function public.consume_credit(text, integer) to authenticated;
