-- Allow a conversation to start directly from a public profile, without
-- requiring an application or feed post as context.

alter table public.message_threads
  drop constraint if exists message_threads_context_check;

alter table public.message_threads
  add constraint message_threads_context_check
  check (
    (job_id is not null and seeker_id is not null and employer_id is not null and post_id is null)
    or (post_id is not null and job_id is null and seeker_id is null and employer_id is null)
    or (job_id is null and post_id is null and seeker_id is null and employer_id is null)
  );

create unique index if not exists message_threads_direct_key
  on public.message_threads(participant_a_id, participant_b_id)
  where job_id is null and post_id is null;

drop policy if exists "thread participants create valid thread" on public.message_threads;
create policy "thread participants create valid thread" on public.message_threads
  for insert to authenticated
  with check (
    (auth.uid() = participant_a_id or auth.uid() = participant_b_id)
    and participant_a_id <> participant_b_id
    and (
      (
        job_id is not null
        and seeker_id is not null
        and employer_id is not null
        and post_id is null
        and exists (
          select 1
          from public.applications a
          join public.jobs j on j.id = a.job_id
          where a.seeker_id = message_threads.seeker_id
            and j.employer_id = message_threads.employer_id
            and a.job_id = message_threads.job_id
            and (
              (participant_a_id = a.seeker_id and participant_b_id = j.employer_id)
              or (participant_a_id = j.employer_id and participant_b_id = a.seeker_id)
            )
        )
      )
      or (
        post_id is not null
        and job_id is null
        and seeker_id is null
        and employer_id is null
        and exists (
          select 1
          from public.posts p
          where p.id = message_threads.post_id
            and (p.author_id = participant_a_id or p.author_id = participant_b_id)
        )
      )
      or (
        job_id is null
        and post_id is null
        and seeker_id is null
        and employer_id is null
      )
    )
  );

create or replace function public.get_or_create_direct_message_thread(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid := auth.uid();
  first_participant uuid;
  second_participant uuid;
  thread_id uuid;
begin
  if current_user_id is null then
    raise exception 'You must be signed in to send a message';
  end if;

  if p_user_id = current_user_id then
    raise exception 'You cannot message yourself';
  end if;

  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Profile is not available for messaging';
  end if;

  if current_user_id::text < p_user_id::text then
    first_participant := current_user_id;
    second_participant := p_user_id;
  else
    first_participant := p_user_id;
    second_participant := current_user_id;
  end if;

  begin
    insert into public.message_threads (participant_a_id, participant_b_id)
    values (first_participant, second_participant)
    returning id into thread_id;
  exception when unique_violation then
    select id into thread_id
    from public.message_threads
    where participant_a_id = first_participant
      and participant_b_id = second_participant
      and job_id is null
      and post_id is null;
  end;

  return thread_id;
end;
$$;

revoke all on function public.get_or_create_direct_message_thread(uuid) from public;
revoke all on function public.get_or_create_direct_message_thread(uuid) from anon;
grant execute on function public.get_or_create_direct_message_thread(uuid) to authenticated;
