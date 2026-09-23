-- AI-Powered Response Manager (bundle spec 2.5) — Premium only.
--
-- "Automated candidate response handling". Two capabilities, deliberately of
-- different risk, and therefore of different defaults:
--
--   suggest_reply    Drafts a reply to a candidate message. ALWAYS a draft the
--                    recruiter sends or discards. Free-form conversation is
--                    where an automated reply can do real reputational damage
--                    ("yes, we can sponsor your visa"), so nothing here sends
--                    itself, in either mode.
--
--   acknowledge      Application received -> a personalised acknowledgement.
--                    Bounded, factual, and the thing candidates actually
--                    complain about not getting, so THIS is what `auto_send`
--                    governs. It is off by default regardless.
--
-- Read that as: the tier feature is real automation, but the automation is
-- pointed at the message where being wrong is cheap.

create table if not exists public.ai_response_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  enabled boolean not null default false,
  -- 'draft'      suggestions only, a human sends everything
  -- 'auto_send'  acknowledgements go out by themselves; replies still draft
  mode text not null default 'draft' check (mode in ('draft', 'auto_send')),
  tone text not null default 'professional' check (tone in ('professional', 'friendly', 'concise')),
  acknowledge_applications boolean not null default true,
  signature text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists ai_response_settings_set_updated_at on public.ai_response_settings;
create trigger ai_response_settings_set_updated_at
  before update on public.ai_response_settings
  for each row execute function public.set_updated_at();

-- Premium gate, in the database rather than only in the edge function. Turning
-- the feature on is the privileged act; a downgrade does not have to race to
-- switch it off, because the function checks the live tier before generating
-- anything and the row simply stops being honoured.
create or replace function public.enforce_response_manager_tier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed boolean;
begin
  if new.enabled then
    select ai_response_manager into v_allowed
      from public.plan_features
     where plan = public.effective_plan(new.organization_id);
    if not coalesce(v_allowed, false) then
      raise exception 'The AI Response Manager is a Premium feature'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ai_response_settings_enforce_tier on public.ai_response_settings;
create trigger ai_response_settings_enforce_tier
  before insert or update on public.ai_response_settings
  for each row execute function public.enforce_response_manager_tier();

alter table public.ai_response_settings enable row level security;

drop policy if exists "org reads response settings" on public.ai_response_settings;
create policy "org reads response settings" on public.ai_response_settings
  for select to authenticated
  using (private.is_org_member(organization_id));

-- Writing settings is a settings change, so it rides the same permission as the
-- rest of the organisation's configuration rather than inventing a new one.
drop policy if exists "org writes response settings" on public.ai_response_settings;
create policy "org writes response settings" on public.ai_response_settings
  for all to authenticated
  using (private.has_org_permission(organization_id, 'branding.manage'))
  with check (private.has_org_permission(organization_id, 'branding.manage'));

grant select, insert, update on public.ai_response_settings to authenticated;
