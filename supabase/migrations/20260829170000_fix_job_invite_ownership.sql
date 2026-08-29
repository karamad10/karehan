-- SECURITY FIX: restore the job-ownership check on job_invites inserts.
--
-- The original policy had two conditions:
--     employer_id = auth.uid()
--   AND the job belongs to that employer
--
-- The org-model rewrite (20260829130000) replaced it with a permission check
-- alone, dropping the second condition. That let any employer holding
-- `candidates.search` create an invite against ANY job in the system —
-- including another company's — and the invite would appear to the seeker as
-- coming from that job's employer.
--
-- Caught by supabase/tests/invites.integration.test.ts
-- ("an employer cannot invite to another employer's job").

drop policy if exists "employer sends invites" on public.job_invites;
create policy "employer sends invites" on public.job_invites
  for insert to authenticated
  with check (
    -- The caller may act for this organisation…
    private.has_org_permission(employer_id, 'candidates.search')
    -- …the job actually belongs to it…
    and exists (
      select 1 from public.jobs j
      where j.id = job_invites.job_id
        and j.employer_id = job_invites.employer_id
    )
    -- …and the caller may act on this specific job (narrows hiring managers
    -- to their assigned jobs).
    and private.can_access_job(job_id)
  );
