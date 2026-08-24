-- Ranking RPCs + weekly schedule for the AI companion matcher.
--
-- Ranking runs in Postgres (hnsw cosine index on the embeddings) so the Edge
-- Function never pulls the whole corpus. Each RPC reads the user's own stored
-- intent_embedding and returns the nearest candidates. security definer so the
-- service-role caller gets a stable search_path; results are scoped to the id
-- passed in.

-- Seeker → jobs. Active jobs with an embedding the seeker hasn't applied to,
-- nearest first. similarity = 1 - cosine_distance (1.0 = identical).
create or replace function public.ai_match_jobs_for_seeker(p_seeker uuid, p_limit int default 5)
returns table (job_id uuid, title text, company_name text, similarity real)
language sql stable security definer set search_path = public, extensions as $$
  select j.id, j.title, ep.company_name,
         (1 - (j.embedding <=> s.intent_embedding))::real as similarity
  from public.job_seeker_profiles s
  join public.jobs j
    on j.status = 'active' and j.embedding is not null
  left join public.employer_profiles ep on ep.profile_id = j.employer_id
  where s.profile_id = p_seeker
    and s.intent_embedding is not null
    and not exists (
      select 1 from public.applications a
      where a.job_id = j.id and a.seeker_id = p_seeker
    )
  order by j.embedding <=> s.intent_embedding
  limit greatest(p_limit, 1);
$$;

-- Employer → candidate seekers. v1 matches the employer's intent embedding
-- against each seeker's own intent embedding (both describe the role/skills);
-- a dedicated seeker *profile* embedding is a future refinement. Only seekers
-- who opted into AI matching (and therefore have an embedding) are considered.
create or replace function public.ai_match_candidates_for_employer(p_employer uuid, p_limit int default 5)
returns table (seeker_id uuid, full_name text, headline text, similarity real)
language sql stable security definer set search_path = public, extensions as $$
  select s.profile_id, p.full_name, s.headline,
         (1 - (s.intent_embedding <=> e.intent_embedding))::real as similarity
  from public.employer_profiles e
  join public.job_seeker_profiles s
    on s.ai_match_enabled and s.intent_embedding is not null
  join public.profiles p on p.id = s.profile_id
  where e.profile_id = p_employer
    and e.intent_embedding is not null
  order by s.intent_embedding <=> e.intent_embedding
  limit greatest(p_limit, 1);
$$;

grant execute on function public.ai_match_jobs_for_seeker(uuid, int) to service_role;
grant execute on function public.ai_match_candidates_for_employer(uuid, int) to service_role;

-- Fire the ai-weekly-match Edge Function. Mirrors invoke_send_push: only runs
-- when app.ai_match_url is configured, so local dev without the setting is a
-- no-op instead of an error.
create or replace function public.invoke_ai_weekly_match()
returns void
language plpgsql
security definer
set search_path = public as $$
declare
  fn_url text := current_setting('app.ai_match_url', true);
  fn_key text := current_setting('app.ai_match_key', true);
begin
  if fn_url is null or fn_url = '' then
    raise notice 'app.ai_match_url not set; skipping ai-weekly-match invoke';
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ai-match-secret', coalesce(fn_key, '')
    ),
    body := '{}'::jsonb
  );
end; $$;

-- Weekly schedule: Monday 07:00 UTC. Wrapped defensively — pg_cron may be
-- unavailable in some local setups, and we don't want that to fail the migration.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.unschedule(jobid) from cron.job where jobname = 'ai-weekly-match';
    exception when others then
      raise notice 'could not unschedule ai-weekly-match: %', sqlerrm;
    end;
    begin
      perform cron.schedule('ai-weekly-match', '0 7 * * 1', 'select public.invoke_ai_weekly_match();');
    exception when others then
      raise notice 'could not schedule ai-weekly-match: %', sqlerrm;
    end;
  else
    raise notice 'pg_cron not installed; ai-weekly-match not scheduled';
  end if;
end $$;
