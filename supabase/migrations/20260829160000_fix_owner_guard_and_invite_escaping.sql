-- Two fixes to the organization work.
--
-- 1. guard_last_owner() aborted legitimate cascade deletes.
--    Deleting an employer account cascades
--      auth.users -> profiles -> employer_profiles -> organizations
--                             -> organization_members
--    and the guard saw "the last owner is being removed" and raised, so
--    delete_own_account() failed for every employer, and `org.delete` could
--    never succeed either. The guard must only protect a LIVE organization
--    from losing its last owner, not one that is being torn down.
--
-- 2. The invite email interpolated company_name and the inviter's full_name
--    straight into HTML. Both are unconstrained user-supplied text, so a
--    company name could inject markup or a link into mail sent from our own
--    domain to an arbitrary address.

create or replace function public.html_escape(input text)
returns text
language sql
immutable
parallel safe
as $$
  select case when input is null then null else
    replace(replace(replace(replace(replace(
      input, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
  end;
$$;
comment on function public.html_escape(text) is
  'Escapes the five HTML-significant characters. For interpolating user text into emails built in SQL.';


create or replace function public.guard_last_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid := coalesce(old.organization_id, new.organization_id);
  v_owners integer;
begin
  if tg_op = 'UPDATE' and old.role = 'owner' and new.role = 'owner' then
    return new;
  end if;
  if old.role <> 'owner' then
    return coalesce(new, old);
  end if;

  -- Cascade teardown: the organization, or the member's own profile, is going
  -- away in this same statement. There is nothing left to protect.
  if not exists (select 1 from public.organizations o where o.id = v_org)
     or not exists (select 1 from public.profiles p where p.id = old.user_id) then
    return coalesce(new, old);
  end if;

  select count(*) into v_owners
  from public.organization_members
  where organization_id = v_org and role = 'owner';

  if v_owners <= 1 then
    raise exception 'an organization must keep at least one owner'
      using errcode = 'check_violation';
  end if;

  return coalesce(new, old);
end;
$$;
revoke execute on function public.guard_last_owner() from public, anon, authenticated;


create or replace function public.email_organization_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url        text := public.app_setting('app.send_email_url');
  fn_key        text := public.app_setting('app.send_email_key');
  app_url       text := coalesce(public.app_setting('app.public_url'), 'https://talentsouq.it.com');
  company_plain text;
  company_html  text;
  inviter_html  text;
  accept        text;
begin
  if fn_url is null or fn_key is null then
    return new;
  end if;

  select ep.company_name into company_plain
  from public.employer_profiles ep
  where ep.profile_id = new.organization_id;

  -- The subject is plain text; only the HTML body needs escaping.
  company_html := public.html_escape(coalesce(company_plain, 'a company'));

  select public.html_escape(coalesce(p.full_name, '')) into inviter_html
  from public.profiles p
  where p.id = new.invited_by;

  accept := app_url || '/invite?token=' || new.token::text;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || fn_key,
      'x-send-email-secret', fn_key
    ),
    body := jsonb_build_object(
      'to', new.email,
      'subject', coalesce(company_plain, 'A company') || ' invited you to TalentSouq',
      'html',
        '<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px">' ||
        '<h1 style="font-size:20px;margin:0 0 16px">You have been invited to ' ||
          company_html || ' on TalentSouq</h1>' ||
        '<p style="font-size:15px;line-height:1.6;color:#333">' ||
          case when coalesce(inviter_html, '') <> ''
               then inviter_html || ' has invited you'
               else 'You have been invited' end ||
          ' to join as <strong>' || replace(new.role::text, '_', ' ') || '</strong>.</p>' ||
        '<p style="margin:24px 0"><a href="' || accept ||
          '" style="background:#2F5D50;color:#fff;padding:12px 22px;border-radius:8px;' ||
          'text-decoration:none;display:inline-block;font-weight:600">Accept invitation</a></p>' ||
        '<p style="font-size:13px;color:#666">This invitation expires on ' ||
          to_char(new.expires_at, 'DD Mon YYYY') ||
          '. It only works for this email address (' || public.html_escape(new.email) || ').</p>' ||
        '<p style="font-size:12px;color:#999;margin-top:24px">' ||
          'If you were not expecting this, you can ignore this email.</p>' ||
        '</div>'
    )
  );

  return new;
end;
$$;
revoke execute on function public.email_organization_invite() from public, anon, authenticated;
