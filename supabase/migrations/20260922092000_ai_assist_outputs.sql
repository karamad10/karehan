-- Generated AI drafts, kept.
--
-- Every generator's output lived in React state, so leaving the applicant
-- screen destroyed it: a candidate summary the employer had just spent an AI
-- credit on was gone the moment they opened the CV and came back, and the only
-- way to read it again was to pay for it again. Worse on a team — a colleague
-- could not see the brief at all.
--
-- Keyed by the ORGANIZATION, like every other balance and artefact in the
-- product, so the work one recruiter paid for belongs to the company.
create table if not exists public.ai_assist_outputs (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- The application (or, for a job description, the job) the draft is about.
  subject_id uuid not null,
  feature text not null check (
    feature in ('job_description', 'candidate_summary', 'interview_questions', 'offer_letter')
  ),
  result jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, subject_id, feature)
);

drop trigger if exists ai_assist_outputs_set_updated_at on public.ai_assist_outputs;
create trigger ai_assist_outputs_set_updated_at
  before update on public.ai_assist_outputs
  for each row execute function public.set_updated_at();

alter table public.ai_assist_outputs enable row level security;

-- Anyone on the team may read a draft the organization paid for.
drop policy if exists "org reads ai drafts" on public.ai_assist_outputs;
create policy "org reads ai drafts" on public.ai_assist_outputs
  for select to authenticated
  using (private.is_org_member(organization_id));

-- Writes come from the edge function (service role), which has already charged
-- the credit. A client that could write here directly could fabricate a draft
-- without paying for it, so authenticated callers may delete their team's
-- drafts but never write one.
drop policy if exists "org clears ai drafts" on public.ai_assist_outputs;
create policy "org clears ai drafts" on public.ai_assist_outputs
  for delete to authenticated
  using (private.is_org_member(organization_id));

grant select, delete on public.ai_assist_outputs to authenticated;

create index if not exists ai_assist_outputs_subject_idx
  on public.ai_assist_outputs (subject_id);
