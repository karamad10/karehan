-- Hosted projects can explicitly grant new public-schema functions to the API
-- roles via default privileges. Revoking from PUBLIC alone does not remove
-- those direct grants, so harden every current SECURITY DEFINER function.

revoke execute on function public.add_or_link_certification(text) from public, anon;
revoke execute on function public.add_or_link_skill(text) from public, anon;
revoke execute on function public.delete_own_account() from public, anon;
revoke execute on function public.follow_list(uuid, boolean) from public, anon;
revoke execute on function public.is_employer() from public, anon;
revoke execute on function public.public_profile(uuid) from public, anon;
revoke execute on function public.set_initial_social_signup_role(public.user_role) from public, anon;

-- Trigger/internal functions are never client-callable. Trigger execution does
-- not depend on API-role EXECUTE privileges.
revoke execute on function public.cleanup_expired_test_data() from public, anon, authenticated;
revoke execute on function public.email_application_submitted() from public, anon, authenticated;
revoke execute on function public.enforce_job_plan_limits() from public, anon, authenticated;
revoke execute on function public.guard_application_update() from public, anon, authenticated;
revoke execute on function public.guard_invite_update() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.invoke_send_push() from public, anon, authenticated;
revoke execute on function public.notify_application_received() from public, anon, authenticated;
revoke execute on function public.notify_invite_received() from public, anon, authenticated;
revoke execute on function public.notify_job_alerts() from public, anon, authenticated;
revoke execute on function public.notify_status_update() from public, anon, authenticated;
do $$
begin
  -- This event-trigger helper exists on some hosted projects but is not part of
  -- every clean local database. Harden it where present without making the
  -- migration chain environment-dependent.
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;

-- Document the intended client/service surface explicitly.
grant execute on function public.add_or_link_certification(text) to authenticated;
grant execute on function public.add_or_link_skill(text) to authenticated;
grant execute on function public.delete_own_account() to authenticated;
grant execute on function public.follow_list(uuid, boolean) to authenticated;
grant execute on function public.is_employer() to authenticated;
grant execute on function public.public_profile(uuid) to authenticated;
grant execute on function public.set_initial_social_signup_role(public.user_role) to authenticated;
grant execute on function public.cleanup_expired_test_data() to service_role;
