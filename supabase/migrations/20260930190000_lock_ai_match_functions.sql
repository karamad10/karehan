-- The AI matching functions are for the edge functions only.
--
-- 20260812122000_ai_match_ranking granted them to service_role but never took
-- away the EXECUTE that Postgres gives PUBLIC by default, so anyone — signed in
-- or not — could call them through /rest/v1/rpc:
--   · ai_match_candidates_for_employer(any employer id) returned the names and
--     headlines of the job seekers matched to that employer;
--   · ai_match_jobs_for_seeker(any seeker id) revealed that seeker's matches;
--   · invoke_ai_weekly_match() started the paid weekly AI run on demand.
-- Their only callers are the edge functions (service role, _shared/match.ts)
-- and pg_cron (runs as postgres), which keep access.

revoke execute on function public.ai_match_candidates_for_employer(uuid, int) from public, anon, authenticated;
revoke execute on function public.ai_match_jobs_for_seeker(uuid, int) from public, anon, authenticated;
revoke execute on function public.invoke_ai_weekly_match() from public, anon, authenticated;

grant execute on function public.ai_match_candidates_for_employer(uuid, int) to service_role;
grant execute on function public.ai_match_jobs_for_seeker(uuid, int) to service_role;
grant execute on function public.invoke_ai_weekly_match() to service_role;
