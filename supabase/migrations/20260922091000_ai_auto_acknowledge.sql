-- Automatic application acknowledgements (bundle spec 2.5).
--
-- The Response Manager screen has offered "Send acknowledgements
-- automatically" since it shipped, and nothing has ever called the function
-- that writes one: `ai-response-manager` supports `action: "acknowledge"`, but
-- its only caller is the employer pressing a button in a conversation. A switch
-- that silently does nothing is worse than no switch.
--
-- The path is the one the push and embed invokes already use: an AFTER INSERT
-- trigger on applications posts to the edge function, and the whole thing is a
-- no-op until the two secrets exist, so this migration is safe to replay on a
-- project that has not been configured yet.
--
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/ai-response-manager', 'app.ai_ack_url');
--   select vault.create_secret('<the AI_ACK_SECRET function secret>', 'app.ai_ack_key');

-- Idempotency. Stripe-style at-least-once delivery applies here too: a retried
-- http_post must not produce a second acknowledgement.
alter table public.applications
  add column if not exists ai_acknowledged_at timestamptz;

comment on column public.applications.ai_acknowledged_at is
  'When the AI Response Manager sent the automatic acknowledgement. Null = never.';

/**
 * The application's message thread, resolved without a session.
 *
 * `get_or_create_message_thread` requires `auth.uid()` to be one of the two
 * parties, which is right for a person and impossible for the acknowledgement
 * path, where the sender is a scheduled job rather than someone holding a
 * session. Service role only — never granted to anon or authenticated, so it
 * cannot be used to conjure a thread with a stranger.
 */
create or replace function public.admin_application_thread(p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seeker uuid;
  v_employer uuid;
  v_job uuid;
  v_first uuid;
  v_second uuid;
  v_thread uuid;
begin
  select a.seeker_id, j.employer_id, j.id
    into v_seeker, v_employer, v_job
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = p_application_id;

  if v_job is null then
    raise exception 'Application % not found', p_application_id;
  end if;

  if v_seeker::text < v_employer::text then
    v_first := v_seeker; v_second := v_employer;
  else
    v_first := v_employer; v_second := v_seeker;
  end if;

  begin
    insert into public.message_threads (
      participant_a_id, participant_b_id, seeker_id, employer_id, job_id
    ) values (v_first, v_second, v_seeker, v_employer, v_job)
    returning id into v_thread;
  exception when unique_violation then
    select id into v_thread
    from public.message_threads
    where seeker_id = v_seeker and employer_id = v_employer and job_id = v_job;
  end;

  return v_thread;
end; $$;

revoke all on function public.admin_application_thread(uuid) from public, anon, authenticated;
grant execute on function public.admin_application_thread(uuid) to service_role;

/** Posts the new application to the Response Manager. No-op until configured. */
create or replace function public.invoke_ai_acknowledge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url text := public.app_setting('app.ai_ack_url');
  fn_key text := public.app_setting('app.ai_ack_key');
begin
  -- External applications are a link-out to someone else's site; there is no
  -- candidate here to acknowledge.
  if new.is_external then
    return new;
  end if;
  if fn_url is null or fn_key is null then
    return new;
  end if;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      -- The function verifies JWTs, so the service key travels as the bearer;
      -- the shared secret is what tells it this is the trigger and not a
      -- client that guessed the shape of the body.
      'Authorization', 'Bearer ' || fn_key,
      'x-ai-ack-secret', fn_key
    ),
    body := jsonb_build_object('action', 'acknowledge', 'applicationId', new.id, 'auto', true)
  );
  return new;
end; $$;

revoke execute on function public.invoke_ai_acknowledge() from public, anon, authenticated;

drop trigger if exists applications_ai_acknowledge on public.applications;
create trigger applications_ai_acknowledge
  after insert on public.applications
  for each row execute function public.invoke_ai_acknowledge();
