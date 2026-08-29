-- Credits were only ever debited for AI (inside the ai-recruiter-assist edge
-- function). `consume_credit()` had no other caller, so the Job, CV Search and
-- Assessment gauges sat permanently at 0 used no matter what the employer did.
--
-- This charges ASSESSMENT credits only.
--
-- ⚠ Job credits are deliberately NOT charged here. `enforce_job_plan_limits()`
--   (20260604081813) already limits the free plan to 2 *concurrently active*
--   jobs, and closing one frees the slot immediately. Charging a job credit per
--   post would layer a *monthly consumption* limit on top — 2 posts per month,
--   with no refund when a job is closed — which is a different and stricter
--   product rule. That is a pricing decision, not a bug fix, and the allowance
--   numbers are still placeholders. Left alone on purpose.
--
-- ⚠ CV Search credits are likewise not charged: a search is a read with no row
--   to hang a trigger on, and gating candidate search is the same kind of
--   pricing decision.

/**
 * Charge a credit without letting the charge break the underlying action for
 * callers that have no organization context.
 *
 * Seed scripts, admin tooling and the integration tests insert as the service
 * role, where auth.uid() is null and current_org() therefore resolves to null.
 * Those must not be charged and must not error — otherwise seeding a database
 * fails outright.
 */
create or replace function private.try_consume_credit(p_type text, p_amount integer default 1)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    return; -- service role / seed: no organization to charge
  end if;
  perform public.consume_credit(p_type, p_amount);
end;
$$;
revoke execute on function private.try_consume_credit(text, integer) from public, anon;

-- ── Assessment credits ─────────────────────────────────────────────────────
-- Net-new behaviour: there was no prior rule governing how many assessments an
-- employer may send, so charging here regresses nothing.
create or replace function public.charge_assessment_credit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.try_consume_credit('assessment', 1);
  return new;
end;
$$;
revoke execute on function public.charge_assessment_credit() from public, anon, authenticated;

drop trigger if exists assessments_charge_credit on public.assessments;
create trigger assessments_charge_credit
  after insert on public.assessments
  for each row execute function public.charge_assessment_credit();
