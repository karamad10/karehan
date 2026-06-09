alter type public.notification_type add value if not exists 'message_received';

create or replace function public.notify_message_received()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_seeker uuid; v_employer uuid; v_job uuid;
  v_recipient uuid; v_recipient_role text; v_sender_name text;
begin
  select a.seeker_id, j.employer_id, j.id
    into v_seeker, v_employer, v_job
    from public.applications a join public.jobs j on j.id = a.job_id
    where a.id = new.application_id;
  if not found then
    return new;
  end if;

  if new.sender_id = v_seeker then
    v_recipient := v_employer; v_recipient_role := 'employer';
  elsif new.sender_id = v_employer then
    v_recipient := v_seeker; v_recipient_role := 'job_seeker';
  else
    return new;  -- sender is not a participant (shouldn't happen under RLS); skip
  end if;

  select full_name into v_sender_name from public.profiles where id = new.sender_id;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_recipient, 'message_received',
    coalesce(v_sender_name, 'New message'),
    left(new.body, 140),
    jsonb_build_object('applicationId', new.application_id, 'jobId', v_job, 'recipientRole', v_recipient_role)
  );
  return new;
end; $$;

create trigger messages_notify_received
  after insert on public.messages for each row execute function public.notify_message_received();
