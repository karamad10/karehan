-- Trigger functions were reachable as PostgREST RPC endpoints because they
-- inherit the default PUBLIC execute grant. Calling one directly errors (NEW /
-- TG_OP are unset outside a trigger), but they are needless attack surface on
-- the public API, and the Supabase database linter flags them
-- (0028_anon_security_definer_function_executable).
--
-- Revoking EXECUTE does NOT stop the triggers from firing: trigger execution
-- does not check the EXECUTE privilege on the function.
--
-- The user-facing RPCs added alongside these — consume_credit,
-- sync_employer_credits, accept_organization_invite — keep their grant to
-- `authenticated` on purpose; they are meant to be called by signed-in users.
revoke execute on function public.create_org_for_employer() from public, anon, authenticated;
revoke execute on function public.guard_last_owner() from public, anon, authenticated;
revoke execute on function public.notify_interview_scheduled() from public, anon, authenticated;
revoke execute on function public.set_interview_employer() from public, anon, authenticated;
revoke execute on function public.set_application_note_employer() from public, anon, authenticated;
