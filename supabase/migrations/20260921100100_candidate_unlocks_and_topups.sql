-- Candidate unlocks, and pay-as-you-go top-ups.
--
-- ── Why unlocks exist ──────────────────────────────────────────────────────
-- Both specs sell a "summary view" meter — the bundle spec as "CV Summary View:
-- limited / unlimited", the freelance spec as "candidate unlocks per month" —
-- and until now `cv_summary` was the one balance in the system that metered
-- nothing at all, because there was no moment in the product that counted as
-- viewing a summary. An unlock is that moment: the first time an organization
-- opens a candidate's full profile out of search, it spends one credit and the
-- candidate stays open to them from then on.
--
-- Charging per view instead would bill an employer again for re-reading a
-- shortlist they already paid for, which is why the row below is permanent.

create table if not exists public.candidate_unlocks (
  employer_id uuid not null references public.organizations(id) on delete cascade,
  seeker_id uuid not null references public.profiles(id) on delete cascade,
  unlocked_by uuid references public.profiles(id) on delete set null,
  unlocked_at timestamptz not null default now(),
  primary key (employer_id, seeker_id)
);

create index if not exists candidate_unlocks_seeker_idx on public.candidate_unlocks(seeker_id);

grant select on public.candidate_unlocks to authenticated;
alter table public.candidate_unlocks enable row level security;

-- Read-only to clients: the row is created by unlock_candidate() alone, so a
-- client cannot grant itself an unlock by inserting one.
drop policy if exists "org reads own unlocks" on public.candidate_unlocks;
create policy "org reads own unlocks" on public.candidate_unlocks
  for select to authenticated
  using (private.is_org_member(employer_id));

/**
 * Unlock a candidate for the caller's organization.
 *
 * Returns true when this call spent a credit, false when the candidate was
 * already unlocked. Idempotent on purpose: the client can call it every time
 * the profile is opened and only the first one costs anything.
 */
create or replace function public.unlock_candidate(p_seeker uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := private.current_org();
  v_uid uuid := (select auth.uid());
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;
  if not private.has_org_permission(v_org, 'candidates.search') then
    raise exception 'not allowed to unlock candidates' using errcode = '42501';
  end if;
  if not exists (select 1 from public.job_seeker_profiles where profile_id = p_seeker) then
    raise exception 'candidate not found';
  end if;

  if exists (
    select 1 from public.candidate_unlocks
     where employer_id = v_org and seeker_id = p_seeker
  ) then
    return false;
  end if;

  -- Charge first: if the allowance is spent this raises and no row is written,
  -- so a refused unlock cannot leave the candidate open.
  perform public.consume_credit('cv_summary', 1);

  insert into public.candidate_unlocks (employer_id, seeker_id, unlocked_by)
  values (v_org, p_seeker, v_uid)
  on conflict do nothing;

  return true;
end;
$$;
revoke execute on function public.unlock_candidate(uuid) from public, anon;
grant execute on function public.unlock_candidate(uuid) to authenticated;


-- ── Top-ups ────────────────────────────────────────────────────────────────
-- "a pay-as-you-go top-up option lets a recruiter buy extra searches/unlocks
-- without upgrading tiers — useful for a one-off busy month."
--
-- A ledger rather than a bare counter: a balance that can be bought needs an
-- audit trail, and the Stripe reference is what makes granting idempotent when
-- the same webhook is delivered twice (Stripe retries, and at-least-once is the
-- only guarantee it offers).
create table if not exists public.credit_topups (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.organizations(id) on delete cascade,
  credit_type text not null check (credit_type in ('job', 'cv_search', 'cv_view', 'cv_summary', 'outreach_email', 'ai', 'assessment')),
  amount integer not null check (amount > 0),
  /** Stripe payment intent / checkout session. Null for an admin grant. */
  reference text,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists credit_topups_reference_key
  on public.credit_topups(reference) where reference is not null;
create index if not exists credit_topups_employer_idx
  on public.credit_topups(employer_id, created_at desc);

grant select on public.credit_topups to authenticated;
alter table public.credit_topups enable row level security;
drop policy if exists "org reads own topups" on public.credit_topups;
create policy "org reads own topups" on public.credit_topups
  for select to authenticated
  using (private.is_org_member(employer_id));

/**
 * Add purchased credits to a balance.
 *
 * Service role only — it takes an arbitrary employer id and hands out paid
 * goods. Called by the Stripe webhook when a top-up payment succeeds. Returns
 * false when this reference has already been granted, so a redelivered webhook
 * is a no-op rather than a double grant.
 */
create or replace function public.grant_credits(
  p_employer uuid,
  p_credit_type text,
  p_amount integer,
  p_reference text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  if p_reference is not null and exists (
    select 1 from public.credit_topups where reference = p_reference
  ) then
    return false;
  end if;

  -- Make sure the row exists before adding to it; a brand-new account may not
  -- have been synced yet.
  perform public.sync_employer_credits_for(p_employer);

  insert into public.credit_topups (employer_id, credit_type, amount, reference)
  values (p_employer, p_credit_type, p_amount, p_reference);

  update public.employer_credits
     set purchased = purchased + p_amount
   where employer_id = p_employer and credit_type = p_credit_type;

  if not found then
    -- No allowance row for this type on the current plan: create one carrying
    -- only the purchased amount, so the credits are not silently lost.
    insert into public.employer_credits (employer_id, credit_type, used, total, purchased)
    values (p_employer, p_credit_type, 0, 0, p_amount)
    on conflict (employer_id, credit_type) do update
      set purchased = employer_credits.purchased + excluded.purchased;
  end if;

  return true;
end;
$$;
revoke execute on function public.grant_credits(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.grant_credits(uuid, text, integer, text) to service_role;
