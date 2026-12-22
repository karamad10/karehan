-- Supabase security advisor fixes (launch-readiness PR 10).
--
-- 1. Two trigger functions were callable through the API by anyone. Calling a
--    trigger function directly only errors, but nothing outside the trigger
--    should reach them. Triggers don't check EXECUTE when they fire, so
--    revoking it changes nothing for inserts and updates.
revoke execute on function public.applications_check_email_source() from public, anon, authenticated;
revoke execute on function public.jobs_client_belongs_to_employer() from public, anon, authenticated;

-- 2. A fixed search_path, so the function can't be pointed at look-alike
--    objects in another schema.
alter function private.contains_objectionable(text) set search_path = pg_catalog, public;

-- Not changed, on purpose:
-- - The other SECURITY DEFINER functions flagged as callable are the API the
--   app and website use (public job board, private contact details, credits);
--   each checks the caller itself, and the database tests cover them.
-- - pg_net stays in public: moving an extension that scheduled jobs use is a
--   risk for no real gain (the advisor marks it WARN).
-- - "Multiple permissive policies" are performance notes; the tables are small.
