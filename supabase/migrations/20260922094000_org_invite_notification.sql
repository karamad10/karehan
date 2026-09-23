-- Tell an invited teammate inside the app, not only by email.
--
-- Inviting someone wrote a row and nothing else. The email trigger existed but
-- depended on `app.send_email_*` being configured — and in production the key
-- was the documentation's placeholder text, so every invitation since August
-- has been answered by the API gateway with a 401 and the invitee heard
-- nothing at all. Email deserves fixing (it is the only channel for someone who
-- has no account yet), but it must not be the ONLY channel: a colleague who is
-- already a TalentSouq user should see the invitation where they already are.
alter type public.notification_type add value if not exists 'org_invite';

create or replace function public.notify_organization_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_company text;
begin
  -- Only someone who already has an account can be notified in-app; everyone
  -- else is reached by the email trigger on the same insert.
  select p.id into v_user
  from public.profiles p
  where lower(p.email) = lower(new.email)
  limit 1;

  if v_user is null then
    return new;
  end if;

  select ep.company_name into v_company
  from public.employer_profiles ep
  where ep.profile_id = new.organization_id;

  insert into public.notifications (user_id, type, title, body, data)
  values (
    v_user,
    'org_invite',
    coalesce(v_company, 'A company') || ' invited you to their team',
    'You have been invited to join as ' || replace(new.role::text, '_', ' ') || '.',
    jsonb_build_object('token', new.token::text, 'organizationId', new.organization_id)
  );

  return new;
end;
$$;

revoke execute on function public.notify_organization_invite() from public, anon, authenticated;

drop trigger if exists organization_invites_notify on public.organization_invites;
create trigger organization_invites_notify
  after insert on public.organization_invites
  for each row execute function public.notify_organization_invite();
