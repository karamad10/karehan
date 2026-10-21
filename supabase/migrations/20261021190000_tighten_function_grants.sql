-- Security housekeeping from the Supabase advisor (21 Oct 2026).
--
-- 1. Trigger functions were callable over the API (/rest/v1/rpc/...). A direct
--    call fails, but nothing should reach them that way at all.
revoke execute on function public.enforce_response_manager_tier() from public, anon, authenticated;
revoke execute on function public.enforce_seat_limit() from public, anon, authenticated;
revoke execute on function public.force_employer_badge() from public, anon, authenticated;
revoke execute on function public.invoke_ai_embed_job() from public, anon, authenticated;
revoke execute on function public.propagate_employer_badge() from public, anon, authenticated;

-- 2. Helpers that signed-out visitors could call. Nothing signed out uses them
--    (the website's public pages go through public_jobs / public_job /
--    public_companies / public_career_page, which stay public), and two of them
--    leaked facts about other accounts: whether a seeker has a CV on file, and
--    which plan any employer is on. Signed-in callers (the app, the AI
--    functions) keep access.
revoke execute on function public.cv_on_file(uuid) from public, anon;
revoke execute on function public.effective_plan(uuid) from public, anon;
revoke execute on function public.employer_badge_for(uuid) from public, anon;
revoke execute on function public.branding_included(uuid) from public, anon;
revoke execute on function public.skill_market_sample(text, uuid, int, int) from public, anon;
grant execute on function public.cv_on_file(uuid) to authenticated, service_role;
grant execute on function public.effective_plan(uuid) to authenticated, service_role;
grant execute on function public.employer_badge_for(uuid) to authenticated, service_role;
grant execute on function public.branding_included(uuid) to authenticated, service_role;
grant execute on function public.skill_market_sample(text, uuid, int, int) to authenticated, service_role;

-- 3. Two policies re-evaluated auth.uid() for every row. Same rules, with the
--    call wrapped in a subselect so it runs once per statement.
drop policy if exists "write own post_images" on public.post_images;
create policy "write own post_images" on public.post_images
  for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_images.post_id and p.author_id = (select auth.uid())))
  with check (exists (select 1 from public.posts p where p.id = post_images.post_id and p.author_id = (select auth.uid())));

drop policy if exists "thread participants create valid thread" on public.message_threads;
create policy "thread participants create valid thread" on public.message_threads
  for insert to authenticated
  with check (
    ((select auth.uid()) = participant_a_id or (select auth.uid()) = participant_b_id)
    and participant_a_id <> participant_b_id
    and (
      (
        job_id is not null and seeker_id is not null and employer_id is not null and post_id is null
        and exists (
          select 1
          from public.applications a
          join public.jobs j on j.id = a.job_id
          where a.seeker_id = message_threads.seeker_id
            and j.employer_id = message_threads.employer_id
            and a.job_id = message_threads.job_id
            and (
              (message_threads.participant_a_id = a.seeker_id and message_threads.participant_b_id = j.employer_id)
              or (message_threads.participant_a_id = j.employer_id and message_threads.participant_b_id = a.seeker_id)
            )
        )
      )
      or (
        post_id is not null and job_id is null and seeker_id is null and employer_id is null
        and exists (
          select 1 from public.posts p
          where p.id = message_threads.post_id
            and (p.author_id = message_threads.participant_a_id or p.author_id = message_threads.participant_b_id)
        )
      )
      or (job_id is null and post_id is null and seeker_id is null and employer_id is null)
    )
  );
