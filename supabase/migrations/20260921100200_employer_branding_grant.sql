-- Employer branding: free for 12 months, then a paid add-on.
--
-- From the freelance-recruiter scope document, §"Employer branding add-on":
-- "let an employer add their company logo to their job/company profile page for
-- employer branding. Free for the first 12 months after launch; after that it
-- becomes a paid Employer Branding upsell."
--
-- The branding feature itself already exists (20260829133000). What did not was
-- any notion of the grant running out, so nothing would ever have switched over.
--
-- ⚠ The timer runs from ACCOUNT CREATION, not from a global launch date. The
--   source document leaves the choice open ("from account creation, or from
--   launch date — to confirm"); per-account is the one that does not hand a
--   customer who signs up in month 11 a one-month trial. Switch it by updating
--   free_until on existing rows and changing the default below.

create table if not exists public.employer_branding_grants (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  /** Branding is included at no charge until this moment. */
  free_until timestamptz not null,
  /** Set when the add-on has been bought; overrides the timer. */
  paid_until timestamptz,
  created_at timestamptz not null default now()
);

grant select on public.employer_branding_grants to authenticated;
alter table public.employer_branding_grants enable row level security;
drop policy if exists "org reads own branding grant" on public.employer_branding_grants;
create policy "org reads own branding grant" on public.employer_branding_grants
  for select to authenticated
  using (private.is_org_member(organization_id));

-- Everyone who exists today gets their twelve months from now: nobody signed up
-- under a promise that has already expired.
insert into public.employer_branding_grants (organization_id, free_until)
select o.id, now() + interval '12 months'
from public.organizations o
on conflict (organization_id) do nothing;

create or replace function public.grant_branding_on_org()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.employer_branding_grants (organization_id, free_until)
  values (new.id, now() + interval '12 months')
  on conflict (organization_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.grant_branding_on_org() from public, anon, authenticated;

drop trigger if exists organizations_grant_branding on public.organizations;
create trigger organizations_grant_branding
  after insert on public.organizations
  for each row execute function public.grant_branding_on_org();

/**
 * Is employer branding included for this organization right now?
 *
 * Three ways to yes: inside the free window, inside a paid window, or on a tier
 * that includes it outright (Premium already sells the Featured Employer badge
 * and its branding surface — charging twice for it would be a downgrade).
 */
create or replace function public.branding_included(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select g.free_until > now() or coalesce(g.paid_until, 'epoch'::timestamptz) > now()
    from public.employer_branding_grants g
    where g.organization_id = p_org
  ), false)
  or public.effective_plan(p_org) = 'premium';
$$;
grant execute on function public.branding_included(uuid) to authenticated;


-- ── Hardening: pin the search_path on the three functions that lacked one ──
-- Flagged by `supabase db advisors --level warn` (function_search_path_mutable).
-- None of the three resolves an unqualified table name today, so none is
-- currently exploitable — but a function whose search_path a caller controls is
-- one edit away from being so, and these are the last three in the schema
-- without one. `alter function` rather than `create or replace` so the bodies
-- stay where they were written.
alter function public.credit_ceiling(integer, integer, integer) set search_path = public;
alter function public.quota_window(text, timestamptz, timestamptz) set search_path = public;
alter function public.html_escape(text) set search_path = public;
