-- Organization invitations were written to the database but nothing ever told
-- the invitee. This sends the email, following the same pattern as
-- email_application_submitted(): a no-op until app.send_email_url/key are
-- configured, so it can ship before the secrets are set without erroring.
--
-- Settings are read through public.app_setting(), which checks Vault first and
-- falls back to the legacy GUCs (see 20260818120000_app_setting_vault.sql).

create or replace function public.email_organization_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fn_url   text := public.app_setting('app.send_email_url');
  fn_key   text := public.app_setting('app.send_email_key');
  app_url  text := coalesce(public.app_setting('app.public_url'), 'https://talentsouq.it.com');
  company  text;
  inviter  text;
  accept   text;
begin
  if fn_url is null or fn_key is null then
    return new;
  end if;

  select ep.company_name into company
  from public.employer_profiles ep
  where ep.profile_id = new.organization_id;

  select coalesce(p.full_name, '') into inviter
  from public.profiles p
  where p.id = new.invited_by;

  -- Web link rather than a raw `talentsouq://` scheme: the recipient may not
  -- have the app, and most mail clients will not render a custom scheme as a
  -- clickable link. The web page hands off to the app when it is installed.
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
      'subject', coalesce(company, 'A company') || ' invited you to TalentSouq',
      'html',
        '<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px">' ||
        '<h1 style="font-size:20px;margin:0 0 16px">You have been invited to ' ||
          coalesce(company, 'a company') || ' on TalentSouq</h1>' ||
        '<p style="font-size:15px;line-height:1.6;color:#333">' ||
          case when inviter <> '' then inviter || ' has' else 'You have been' end ||
          ' invited you to join as <strong>' || replace(new.role::text, '_', ' ') || '</strong>.</p>' ||
        '<p style="margin:24px 0"><a href="' || accept ||
          '" style="background:#2F5D50;color:#fff;padding:12px 22px;border-radius:8px;' ||
          'text-decoration:none;display:inline-block;font-weight:600">Accept invitation</a></p>' ||
        '<p style="font-size:13px;color:#666">This invitation expires on ' ||
          to_char(new.expires_at, 'DD Mon YYYY') ||
          '. It only works for this email address (' || new.email || ').</p>' ||
        '<p style="font-size:12px;color:#999;margin-top:24px">' ||
          'If you were not expecting this, you can ignore this email.</p>' ||
        '</div>'
    )
  );

  return new;
end;
$$;

revoke execute on function public.email_organization_invite() from public, anon, authenticated;

drop trigger if exists organization_invites_send_email on public.organization_invites;
create trigger organization_invites_send_email
  after insert on public.organization_invites
  for each row execute function public.email_organization_invite();
