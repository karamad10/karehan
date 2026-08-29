-- Re-point the writes that still assumed "one user = one employer" at the
-- organization introduced in 20260829130000_organizations.sql.
--
-- Reads were converted by redefining private.owns_application/owns_interview.
-- These are the paths that *write* an employer_id, or that resolved the
-- employer as auth.uid() directly.

-- ── Interviews ─────────────────────────────────────────────────────────────
-- `employer_id` on an interview must be the organization that owns the job,
-- not whoever happened to click Schedule. Otherwise a recruiter's interviews
-- would be invisible to the rest of their team.

drop policy if exists "employer schedules interviews" on public.interviews;
create policy "employer schedules interviews" on public.interviews
  for insert to authenticated
  with check (
    private.owns_application(application_id)
    and exists (
      select 1 from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.id = application_id
        and j.employer_id = interviews.employer_id
        and private.has_org_permission(j.employer_id, 'interviews.manage')
    )
  );

drop policy if exists "employer updates interviews" on public.interviews;
create policy "employer updates interviews" on public.interviews
  for update to authenticated
  using (private.owns_interview(id))
  with check (private.owns_interview(id));

drop policy if exists "employer deletes interviews" on public.interviews;
create policy "employer deletes interviews" on public.interviews
  for delete to authenticated
  using (private.owns_interview(id));

-- Stamp the owning organization server-side so the client cannot get it wrong.
create or replace function public.set_interview_employer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select j.employer_id into new.employer_id
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = new.application_id;
  return new;
end;
$$;

drop trigger if exists interviews_set_employer on public.interviews;
create trigger interviews_set_employer
  before insert on public.interviews
  for each row execute function public.set_interview_employer();

-- Feedback is authored by a person but readable by the organization.
drop policy if exists "employer manages interview feedback" on public.interview_feedback;
create policy "employer manages interview feedback" on public.interview_feedback
  for all to authenticated
  using (private.owns_interview(interview_id))
  with check (private.owns_interview(interview_id));


-- ── Application notes ──────────────────────────────────────────────────────
-- The note is the organization's, so `employer_id` becomes the org rather than
-- the individual author. Reads already went through owns_application().
drop policy if exists "employer writes own applicant notes" on public.application_notes;
create policy "employer writes own applicant notes" on public.application_notes
  for insert to authenticated
  with check (private.owns_application(application_id));

drop policy if exists "employer updates own applicant notes" on public.application_notes;
create policy "employer updates own applicant notes" on public.application_notes
  for update to authenticated
  using (private.owns_application(application_id))
  with check (private.owns_application(application_id));

create or replace function public.set_application_note_employer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  select j.employer_id into new.employer_id
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = new.application_id;
  return new;
end;
$$;

drop trigger if exists application_notes_set_employer on public.application_notes;
create trigger application_notes_set_employer
  before insert or update on public.application_notes
  for each row execute function public.set_application_note_employer();


-- ── Credits ────────────────────────────────────────────────────────────────
-- Balances belong to the organization, so every member draws from one pool.
-- Both functions previously resolved the employer as auth.uid().

create or replace function public.sync_employer_credits()
returns setof public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org  uuid := private.current_org();
  v_plan text;
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;

  select case when s.status in ('trialing', 'active') then 'pro' else 'free' end
    into v_plan
  from public.subscriptions s
  where s.employer_id = v_org;
  v_plan := coalesce(v_plan, 'free');

  insert into public.employer_credits (employer_id, credit_type, used, total)
  select v_org, a.credit_type, 0, a.total
  from public.credit_plan_allowances a
  where a.plan = v_plan
  on conflict (employer_id, credit_type) do nothing;

  update public.employer_credits c
     set used = 0,
         period_start = date_trunc('month', now()),
         period_end = date_trunc('month', now()) + interval '1 month'
   where c.employer_id = v_org and c.period_end <= now();

  update public.employer_credits c
     set total = a.total
    from public.credit_plan_allowances a
   where c.employer_id = v_org
     and a.plan = v_plan
     and a.credit_type = c.credit_type
     and c.total <> a.total;

  return query select * from public.employer_credits where employer_id = v_org;
end;
$$;
revoke execute on function public.sync_employer_credits() from public, anon;
grant execute on function public.sync_employer_credits() to authenticated;

create or replace function public.consume_credit(p_credit_type text, p_amount integer default 1)
returns public.employer_credits
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := private.current_org();
  v_row public.employer_credits;
begin
  if v_org is null then
    raise exception 'not a member of any organization' using errcode = '28000';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;
  if p_credit_type not in ('job', 'cv_search', 'ai', 'assessment') then
    raise exception 'unknown credit type %', p_credit_type;
  end if;

  -- Spending a credit is an action, and actions are permissioned. A viewer
  -- must not be able to burn the organization's AI balance.
  if p_credit_type = 'ai' and not private.has_org_permission(v_org, 'ai.use') then
    raise exception 'not allowed to use AI credits' using errcode = '42501';
  end if;
  if p_credit_type = 'cv_search' and not private.has_org_permission(v_org, 'candidates.search') then
    raise exception 'not allowed to search candidates' using errcode = '42501';
  end if;
  if p_credit_type = 'assessment' and not private.has_org_permission(v_org, 'assessments.manage') then
    raise exception 'not allowed to send assessments' using errcode = '42501';
  end if;
  if p_credit_type = 'job' and not private.has_org_permission(v_org, 'jobs.create') then
    raise exception 'not allowed to post jobs' using errcode = '42501';
  end if;

  perform public.sync_employer_credits();

  select * into v_row from public.employer_credits
  where employer_id = v_org and credit_type = p_credit_type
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
   where employer_id = v_org and credit_type = p_credit_type
  returning * into v_row;

  return v_row;
end;
$$;
revoke execute on function public.consume_credit(text, integer) from public, anon;
grant execute on function public.consume_credit(text, integer) to authenticated;
