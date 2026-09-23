-- Charge the quotas the bundle spec actually sells.
--
-- 20260829180000_charge_credits_on_use.sql deliberately left job and CV-search
-- credits uncharged, on the grounds that turning them into consumption limits
-- was "a pricing decision, not a bug fix", and the allowance numbers were
-- placeholders. The bundle spec has since MADE that decision — "Job Postings:
-- 25 per year" (Basic) / "50 Pro Job Postings per year" (Premium) — so the
-- reservation no longer applies to job postings and this charges them.
--
-- ── What is charged here, and what is not ──────────────────────────────────
--   job            charged below, on insert. A creation quota per the spec.
--   assessment     already charged (20260829180000).
--   ai             already charged, inside ai-recruiter-assist.
--   cv_view        charged in the `cv-access` edge function, which is the only
--                  way to obtain a signed CV URL — a storage read has no row to
--                  hang a trigger on, so the charge lives where the URL is
--                  minted and cannot be skipped by not calling it.
--   cv_search      NOT charged yet. The candidate directory builds its filters
--                  client-side and queries the table directly, so there is no
--                  single server-side chokepoint to charge at. Metering it
--                  honestly means moving that query behind an RPC first.
--   cv_summary     NOT charged yet — same reason.
--   outreach_email NOT charged: the product has no candidate-email feature.
--                  Outreach is in-app messaging, which the spec bills
--                  separately as "standard candidate messaging". Nothing to
--                  meter until an email surface exists.

-- try_consume_credit() promised, in its own comment, to charge "without letting
-- the charge break the underlying action for callers that have no organization
-- context" — but it only ever checked auth.uid(). consume_credit() now resolves
-- the ORGANIZATION (restoring the scoping from 20260829131000), and
-- current_org() is null for an authenticated user who belongs to no
-- organization. Left as it was, such a caller would have every job insert and
-- every new thread fail outright with "not a member of any organization".
create or replace function private.try_consume_credit(p_type text, p_amount integer default 1)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    return; -- service role / seed: nobody to charge
  end if;
  if private.current_org() is null then
    return; -- no organization to bill; do not block the action
  end if;
  perform public.consume_credit(p_type, p_amount);
end;
$$;
revoke execute on function private.try_consume_credit(text, integer) from public, anon;


-- A job posting consumes one job credit when it is created.
--
-- Insert only, and no refund on close: the spec sells postings per year, not
-- concurrent slots. The separate concurrent cap for free
-- (enforce_job_plan_limits) is unchanged and still applies alongside this.
create or replace function public.charge_job_credit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.try_consume_credit('job', 1);
  return new;
end;
$$;
revoke execute on function public.charge_job_credit() from public, anon, authenticated;

drop trigger if exists jobs_charge_credit on public.jobs;
create trigger jobs_charge_credit
  after insert on public.jobs
  for each row execute function public.charge_job_credit();
