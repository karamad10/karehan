-- Employer → candidate matching, for a marketplace where candidates have not
-- written an AI brief.
--
-- The ranking was a single vector comparison between the employer's intent and
-- the CANDIDATE's intent embedding, gated on `ai_match_enabled`. In production
-- that is 0 of 159 candidates: an employer's "Find candidates now" could only
-- ever return nothing, however good their brief, because the other side of the
-- comparison does not exist. Semantic matching cannot be the only path when
-- one side of the market has no embeddings.
--
-- Three tiers, best first:
--   1. Both sides embedded — the original semantic ranking, unchanged.
--   2. Lexical — the employer's brief against the candidate's own words
--      (headline, bio, skills, location). Every candidate has these.
--   3. Nothing matched the words — the most complete profiles, scored low so
--      they read as "worth a look", never as a strong match.
--
-- Tier 3 is deliberate: an employer who has paid for this expects a place to
-- start, and the digest's per-match reason is written from the real profile, so
-- a weak match describes itself honestly rather than being dressed up.
create or replace function public.ai_match_candidates_for_employer(p_employer uuid, p_limit int default 5)
returns table (seeker_id uuid, full_name text, headline text, similarity real)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_embedding extensions.vector;
  v_terms text;
  v_query tsquery;
begin
  select e.intent_embedding into v_embedding
  from public.employer_profiles e
  where e.profile_id = p_employer;

  -- ── 1. Semantic ─────────────────────────────────────────────────────────
  if v_embedding is not null then
    return query
      select s.profile_id, p.full_name, s.headline,
             (1 - (s.intent_embedding <=> v_embedding))::real
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      where s.ai_match_enabled
        and s.intent_embedding is not null
      order by s.intent_embedding <=> v_embedding
      limit greatest(p_limit, 1);
    if found then
      return;
    end if;
  end if;

  -- ── 2. Lexical ──────────────────────────────────────────────────────────
  -- The brief's own words, OR-ed: a candidate matching any of them is a
  -- candidate worth ranking. AND-ing (plainto_tsquery) would demand a profile
  -- containing every word of a sentence, which is how a text fallback ends up
  -- as empty as the vector one it replaced.
  select string_agg(distinct word, ' | ') into v_terms
  from (
    select lower(regexp_replace(token, '[^A-Za-z0-9]', '', 'g')) as word
    from public.employer_profiles e,
         unnest(
           coalesce(
             array(select jsonb_array_elements_text(e.intent_parsed -> 'skills')),
             array[]::text[]
           )
           || coalesce(
                array(select jsonb_array_elements_text(e.intent_parsed -> 'categories')),
                array[]::text[]
              )
           || regexp_split_to_array(
                coalesce(e.intent_parsed ->> 'summary', e.intent_text, ''), '\s+'
              )
         ) as token
    where e.profile_id = p_employer
  ) tokens
  where length(word) > 3;

  if v_terms is not null and v_terms <> '' then
    begin
      v_query := to_tsquery('simple', v_terms);
    exception when others then
      v_query := null;
    end;
  end if;

  if v_query is not null then
    return query
      select s.profile_id, p.full_name, s.headline,
             least(0.95, 0.4 + ts_rank(doc.vec, v_query) * 4)::real
      from public.job_seeker_profiles s
      join public.profiles p on p.id = s.profile_id
      cross join lateral (
        select to_tsvector(
          'simple',
          concat_ws(' ',
            s.headline, s.bio, s.location, s.field_of_study,
            (select string_agg(sk.name, ' ')
               from public.job_seeker_skills jss
               join public.skills sk on sk.id = jss.skill_id
              where jss.profile_id = s.profile_id)
          )
        ) as vec
      ) doc
      where doc.vec @@ v_query
      order by ts_rank(doc.vec, v_query) desc, s.completeness_pct desc nulls last
      limit greatest(p_limit, 1);
    if found then
      return;
    end if;
  end if;

  -- ── 3. Somewhere to start ───────────────────────────────────────────────
  return query
    select s.profile_id, p.full_name, s.headline, 0.2::real
    from public.job_seeker_profiles s
    join public.profiles p on p.id = s.profile_id
    where s.headline is not null
    order by s.completeness_pct desc nulls last, p.created_at desc
    limit greatest(p_limit, 1);
end;
$$;

grant execute on function public.ai_match_candidates_for_employer(uuid, int) to service_role;
