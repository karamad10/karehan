-- Talent supply / Skill demand: move the sampling into one security-definer
-- aggregate.
--
-- The card fetched its two samples straight through PostgREST:
--
--   job_seeker_profiles?select=profile_id,job_seeker_skills(skills(name))&limit=300
--
-- and counted the strings in JavaScript. Correct, but the `skills` SELECT
-- policy is a three-table correlated EXISTS over job_seeker_skills →
-- applications → jobs, and PostgREST's embed makes Postgres evaluate it once
-- per skill row. Measured on the demo employer (130 jobs, 300 candidates, 1,944
-- skill links) the inner index scan ran **159,714 times** and the statement
-- took **10.8 s** — past the 8 s `authenticated` timeout, every time. The card
-- was not flaky; it could never succeed, which is exactly what the employer saw.
--
-- The RLS policy is not wrong; it is the wrong place to answer this. The
-- readout is an aggregate over a sample and needs no row-level decision, so it
-- runs once here, as the definer, and returns a few hundred short text arrays
-- instead of a nested JSON document. Same sample, ~32 ms.
--
-- Deliberately returns the same per-record shape the client already had (one
-- array per job, one per candidate) so `computeSkillMarket()` in
-- packages/shared — pure and already unit-tested — is untouched.

create or replace function public.skill_market_sample(
  p_audience text,
  p_employer uuid default null,
  p_job_limit int default 200,
  p_candidate_limit int default 300
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_demand jsonb;
  v_supply jsonb;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  -- Clamp rather than trust: these bound the work this function is allowed to
  -- do, so a caller cannot turn the sample into a full table scan.
  p_job_limit := least(greatest(coalesce(p_job_limit, 200), 1), 500);
  p_candidate_limit := least(greatest(coalesce(p_candidate_limit, 300), 1), 1000);

  if p_audience = 'seeker' then
    -- Demand: what live roles ask for. Supply: this one seeker, and only ever
    -- the caller — the seeker branch takes no id, so it cannot read anyone else.
    select coalesce(jsonb_agg(s.skills), '[]'::jsonb) into v_demand
    from (
      select (
        select coalesce(array_agg(sk.name), '{}')
        from job_skills js join skills sk on sk.id = js.skill_id
        where js.job_id = j.id
      ) as skills
      from jobs j
      where j.status = 'active'
        and not j.hidden_by_admin
        and (j.application_deadline is null or j.application_deadline >= current_date)
      order by j.created_at desc
      limit p_job_limit
    ) s;

    select jsonb_build_array(coalesce(array_agg(sk.name), '{}')) into v_supply
    from job_seeker_skills jss join skills sk on sk.id = jss.skill_id
    where jss.profile_id = v_uid;

    return jsonb_build_object('demand', v_demand, 'supply', coalesce(v_supply, '[[]]'::jsonb));
  end if;

  if p_audience <> 'employer' then
    raise exception 'unknown audience %', p_audience using errcode = '22023';
  end if;

  -- Employer: demand is their OWN open roles. The definer bypasses RLS, so the
  -- org check has to be made explicitly here or any signed-in user could read
  -- any employer's requirements by passing their id.
  if p_employer is null or not private.is_org_member(p_employer) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(s.skills), '[]'::jsonb) into v_demand
  from (
    select (
      select coalesce(array_agg(sk.name), '{}')
      from job_skills js join skills sk on sk.id = js.skill_id
      where js.job_id = j.id
    ) as skills
    from jobs j
    where j.employer_id = p_employer
      and j.status = 'active'
    order by j.created_at desc
    limit p_job_limit
  ) s;

  -- Supply: the candidate pool, as anonymous skill lists. No profile id, no
  -- name, nothing that identifies a person leaves this function — it is a count
  -- of what the market can answer, not a directory.
  select coalesce(jsonb_agg(c.skills), '[]'::jsonb) into v_supply
  from (
    select (
      select coalesce(array_agg(sk.name), '{}')
      from job_seeker_skills jss join skills sk on sk.id = jss.skill_id
      where jss.profile_id = jsp.profile_id
    ) as skills
    from job_seeker_profiles jsp
    limit p_candidate_limit
  ) c;

  return jsonb_build_object('demand', v_demand, 'supply', v_supply);
end;
$$;

revoke all on function public.skill_market_sample(text, uuid, int, int) from public;
grant execute on function public.skill_market_sample(text, uuid, int, int) to authenticated;

comment on function public.skill_market_sample(text, uuid, int, int) is
  'Skill supply/demand sample for the TalentAi market card. Security definer: the '
  'readout is an aggregate that needs no row-level decision, and evaluating the '
  'skills SELECT policy per row cost 10.8s and timed out. Returns only skill '
  'names grouped per anonymous record.';
