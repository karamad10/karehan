-- Featured Employer Badge (bundle spec 2.5) — a Premium, org-level badge and
-- visibility boost, distinct from the per-job `jobs.is_featured` flag.
--
-- ── Why this is denormalised onto employer_profiles ────────────────────────
-- The badge has to be visible to SEEKERS browsing jobs, and seekers cannot read
-- `subscriptions` (its RLS is org-members-only, correctly — billing state is
-- nobody else's business). employer_profiles is already world-readable to
-- authenticated users and already joined by the job feed for company name and
-- logo, so the badge rides along at no query cost.
--
-- ── Why it is written by a trigger and never by the client ─────────────────
-- Employers CAN update their own employer_profiles row ("own employer write
-- update"). Left alone, any employer could simply set is_featured_employer =
-- true and award themselves a Premium badge for free. The BEFORE trigger below
-- therefore overwrites whatever the client sent with the plan-derived value on
-- every insert and update, so the column is effectively read-only to clients
-- without needing column-level grants that RLS would not express.

alter table public.employer_profiles
  add column if not exists is_featured_employer boolean not null default false;

create or replace function public.employer_badge_for(p_employer uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select f.featured_employer_badge
       from public.plan_features f
      where f.plan = public.effective_plan(p_employer)),
    false
  );
$$;

-- Any write to the profile re-derives the badge, discarding a client-supplied
-- value. This is the escalation guard; the subscriptions trigger below is only
-- what keeps it fresh when the tier changes without the profile being touched.
create or replace function public.force_employer_badge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.is_featured_employer := public.employer_badge_for(new.profile_id);
  return new;
end;
$$;

drop trigger if exists employer_profiles_force_badge on public.employer_profiles;
create trigger employer_profiles_force_badge
  before insert or update on public.employer_profiles
  for each row execute function public.force_employer_badge();

-- Tier changes arrive on `subscriptions` (from the Stripe webhook), which never
-- touches employer_profiles, so propagate.
--
-- DELETE is handled too, and is not hypothetical: the webhook's cancellation
-- path upserts a `canceled` row, but an admin cleanup or an account deletion
-- removes the row outright. Without the delete branch the badge is simply never
-- recomputed and the employer keeps a Premium badge with no subscription behind
-- it — which is exactly what the test caught.
create or replace function public.propagate_employer_badge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_employer uuid;
  v_badge boolean;
begin
  -- NEW is unassigned on DELETE, so branch rather than coalesce across it.
  v_employer := case when tg_op = 'DELETE' then old.employer_id else new.employer_id end;
  v_badge := public.employer_badge_for(v_employer);

  update public.employer_profiles
     set is_featured_employer = v_badge
   where profile_id = v_employer
     and is_featured_employer is distinct from v_badge;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists subscriptions_propagate_employer_badge on public.subscriptions;
create trigger subscriptions_propagate_employer_badge
  after insert or update or delete on public.subscriptions
  for each row execute function public.propagate_employer_badge();

-- Backfill. The BEFORE trigger only fires on write, so existing rows need this.
update public.employer_profiles p
   set is_featured_employer = public.employer_badge_for(p.profile_id)
 where p.is_featured_employer is distinct from public.employer_badge_for(p.profile_id);

-- The job feed filters and orders on this alongside jobs.is_featured.
create index if not exists employer_profiles_featured_idx
  on public.employer_profiles(is_featured_employer)
  where is_featured_employer;
