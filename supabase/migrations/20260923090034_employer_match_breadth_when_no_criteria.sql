-- Employer candidate matching: make the fit score mean something.
--
-- Every match came back at the same percentage. The stored digests show it:
--   employer A → [0.434739, 0.434739, 0.434739, 0.434739, 0.434739]
--   employer B → [0.446318, 0.446318, 0.446318, 0.434739, 0.434739]
-- i.e. "43%" five times on the card, which reads as the matcher not working.
--
-- Three separate causes, all fixed here.
--
-- 1. THE FORMULA. Tier 2 scored `least(0.95, 0.4 + ts_rank(doc, query) * 4)`.
--    `ts_rank` over a tsvector with no assigned weights gives every lexeme
--    weight D (0.1), so it returned ~0.0087 and barely moved between
--    candidates. Times four, on a 0.4 floor, the whole pool lands inside
--    0.40–0.45 and rounds to one or two percentages. Replaced with a score
--    built from things a person would actually cite:
--        coverage      distinct brief terms matched / total terms  (0..1)
--        completeness  how much profile there is to judge
--        recency       how recently they were here
--        score = 0.25 + 0.55*coverage + 0.12*completeness + 0.08*recency
--
-- 2. THE SEMANTIC TIER STARVED THE REST. Tier 1 fired whenever the EMPLOYER
--    had an intent embedding and returned any candidate who had one — but 1 of
--    347 seekers does, so every employer's entire shortlist was that one
--    person, and `if found then return` meant the lexical tier never ran. It
--    now requires a pool big enough to actually rank before it is trusted.
--
-- 3. THE BRIEF'S OWN META-WORDS WERE BEING MATCHED. The intent summary is
--    model-written prose ABOUT the request: "Hiring a candidate." comes back as
--    "Employer is hiring but has not specified job requirements, role, or
--    candidate qualifications". Matching candidates against employer/hiring/
--    requirements/qualifications gave everyone identical coverage. Those words
--    are stoplisted, and below two real terms the function stops pretending to
--    rank at all.
--
-- Tier 3 (nothing to go on) was a flat 0.2 for everybody. Ranking the pool by
-- completeness instead would just hand back the five most-complete profiles,
-- all scoring the maximum — the same flat number in a new hat. With no stated
-- criteria the useful answer is BREADTH: one candidate per field, best of each.
-- The card already tells the employer the shortlist is "a broad mix of fields";
-- this makes that true, and the scores differ because the people genuinely do.
--
-- Measured after: a real brief spreads 58–63%, a brief that says nothing reads
-- 34–35% across five different fields.
--
-- `ai_match_jobs_for_seeker` is untouched: it is pure cosine similarity and was
-- already varying correctly.

create or replace function public.ai_match_candidates_for_employer(
  p_employer uuid,
  p_limit integer default 5
)
returns table(seeker_id uuid, full_name text, headline text, similarity real)
language plpgsql
stable
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_embedding extensions.vector;
  v_words text[];
  v_total int;
  v_pool int;
  v_need int;
  -- Words that describe the ACT of recruiting rather than the person wanted.
  v_stop constant text[] := array[
    'employer','employers','hiring','hire','hires','candidate','candidates',
    'applicant','applicants','looking','seeking','seek','wants','want','need',
    'needs','needed','role','roles','position','positions','vacancy','vacancies',
    'specified','specify','requirement','requirements','qualification',
    'qualifications','experience','experienced','years','team','teams','company',
    'companies','business','someone','person','people','professional',
    'professionals','strong','good','great','excellent','ideal','suitable',
    'preferred','required','must','with','that','this','have','been','their',
    'they','from','will','about','which','other','than','also','more','most',
    'work','working','join','joining'
  ];
begin
  select e.intent_embedding into v_embedding
  from public.employer_profiles e
  where e.profile_id = p_employer;

  v_need := least(greatest(p_limit, 1), 3);

  -- ── 1. Semantic, but only with enough opted-in candidates to rank ────────
  if v_embedding is not null then
    select count(*) into v_pool
    from public.job_seeker_profiles s
    where s.ai_match_enabled and s.intent_embedding is not null;

    if v_pool >= v_need then
      return query
        select s.profile_id, p.full_name, s.headline,
               (1 - (s.intent_embedding <=> v_embedding))::real
        from public.job_seeker_profiles s
        join public.profiles p on p.id = s.profile_id
        where s.ai_match_enabled and s.intent_embedding is not null
        order by s.intent_embedding <=> v_embedding
        limit greatest(p_limit, 1);
      if found then return; end if;
    end if;
  end if;

  -- ── 2. Lexical, scored by how much of the brief is answered ──────────────
  -- Kept as an array rather than an OR-ed tsquery string: the score needs to
  -- know HOW MANY terms matched, not merely that one did.
  select array_agg(distinct word) into v_words
  from (
    select lower(regexp_replace(token, '[^A-Za-z0-9]', '', 'g')) as word
    from public.employer_profiles e,
         unnest(
           coalesce(array(select jsonb_array_elements_text(e.intent_parsed -> 'skills')), array[]::text[])
           || coalesce(array(select jsonb_array_elements_text(e.intent_parsed -> 'categories')), array[]::text[])
           || regexp_split_to_array(coalesce(e.intent_parsed ->> 'summary', e.intent_text, ''), '\s+')
         ) as token
    where e.profile_id = p_employer
  ) tokens
  where length(word) > 3 and word <> all(v_stop);

  v_total := coalesce(cardinality(v_words), 0);

  -- A single surviving term cannot rank anybody: everyone who matches it gets
  -- the same coverage. Below two real terms, say so via tier 3 rather than
  -- dressing a non-answer up as a confident percentage.
  if v_total >= 2 then
    return query
      select s.profile_id, p.full_name, s.headline,
             least(0.97, greatest(0.05,
               0.25
               + 0.55 * (m.hits::real / v_total::real)
               + 0.12 * (coalesce(s.completeness_pct, 0)::real / 100.0)
               + 0.08 * r.recency
             ))::real
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      cross join lateral (
        select to_tsvector('simple', concat_ws(' ',
          s.headline, s.bio, s.location, s.field_of_study,
          (select string_agg(sk.name, ' ')
             from public.job_seeker_skills jss
             join public.skills sk on sk.id = jss.skill_id
            where jss.profile_id = s.profile_id))) as vec
      ) doc
      -- One pass over the document, not one tsquery per term.
      cross join lateral (
        select count(*)::int as hits from unnest(doc.vec) lx where lx.lexeme = any(v_words)
      ) m
      cross join lateral (
        select greatest(0.0, 1.0 - least(
          extract(epoch from (now() - coalesce(p.last_active_at, now() - interval '90 days'))) / 86400.0,
          90.0) / 90.0)::real as recency
      ) r
      where m.hits > 0
      order by m.hits desc, s.completeness_pct desc nulls last, p.last_active_at desc nulls last
      limit greatest(p_limit, 1);
    if found then return; end if;
  end if;

  -- ── 3. Nothing to go on: breadth, not a verdict ──────────────────────────
  return query
    select d.profile_id, d.full_name, d.headline, d.sim
    from (
      select distinct on (coalesce(s.field_of_study, s.headline, '—'))
             s.profile_id, p.full_name, s.headline,
             (0.10
              + 0.13 * (coalesce(s.completeness_pct, 0)::real / 100.0)
              + 0.12 * greatest(0.0, 1.0 - least(
                  extract(epoch from (now() - coalesce(p.last_active_at, now() - interval '90 days'))) / 86400.0,
                  90.0) / 90.0)::real
             )::real as sim
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      where s.headline is not null
      order by coalesce(s.field_of_study, s.headline, '—'),
               s.completeness_pct desc nulls last,
               p.last_active_at desc nulls last
    ) d
    order by d.sim desc
    limit greatest(p_limit, 1);
end;
$function$;
