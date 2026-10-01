-- Employer contact details are for the employer's own team.
--
-- The "read company profiles" policy is `using (true)` for every signed-in
-- user, which is right for the company card on a job — but the grant behind it
-- was table-wide, so any job seeker could read every employer's contact email,
-- phone, trade licence number and AI-matching intent.
--
-- RLS decides rows, not columns, so this narrows the grant instead:
--   · public columns — everything a job card, company page or message header
--     shows — stay readable by any signed-in user;
--   · private columns are readable only through employer_private_profile(),
--     which returns them to members of that organization and to nobody else.
-- Writes are unchanged: the owner-only write policies and UPDATE grant stay.
-- The service role (edge functions, admin tooling) keeps full access.
--
-- A column added to employer_profiles later is NOT readable by signed-in users
-- until it is listed below. packages/shared/src/__tests__/employerColumns.test.ts
-- fails until every column is classified as public or private.

revoke select on public.employer_profiles from authenticated;

grant select (
  profile_id,
  company_name,
  logo_url,
  cover_image_url,
  industry,
  size,
  hq_location,
  website,
  description,
  is_featured_employer,
  account_kind,
  email_domain_verified,
  license_verified,
  career_page_enabled,
  career_page_slug,
  career_page_headline,
  career_page_intro
) on public.employer_profiles to authenticated;

-- Private: contact_name, contact_email, contact_phone, trade_license_no,
-- ai_match_enabled, intent_text, intent_answers, intent_parsed,
-- intent_parsed_at, intent_embedding, last_manual_match_at.

create or replace function public.employer_private_profile(p_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'contact_name', ep.contact_name,
    'contact_email', ep.contact_email,
    'contact_phone', ep.contact_phone,
    'trade_license_no', ep.trade_license_no,
    'ai_match_enabled', ep.ai_match_enabled,
    'intent_text', ep.intent_text,
    'intent_answers', ep.intent_answers,
    'intent_parsed', ep.intent_parsed,
    'intent_parsed_at', ep.intent_parsed_at,
    'last_manual_match_at', ep.last_manual_match_at
  )
  from public.employer_profiles ep
  where ep.profile_id = p_org
    and private.is_org_member(p_org);
$$;

revoke execute on function public.employer_private_profile(uuid) from public, anon;
grant execute on function public.employer_private_profile(uuid) to authenticated;
