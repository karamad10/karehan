-- ATS five-stage funnel (docs/specs/employer-mobile-app.md, Section 3).
--
-- The spec's funnel is  Applied -> Screening -> Interview -> Offer -> Hired.
-- The existing `application_status` enum covers only three of those five:
--
--     Applied    = 'submitted'      (existing)
--     Screening  = 'under_review'   (existing)
--     Interview  = 'interview'      (ADDED HERE)
--     Offer      = 'offer'          (ADDED HERE)
--     Hired      = 'hired'          (existing)
--
-- `shortlisted` and `rejected` are kept for backward compatibility: existing
-- rows still carry them and the seeker-facing status copy still renders them.
-- In the funnel rollup `shortlisted` is counted under Screening and `rejected`
-- is off-funnel (terminal). See packages/shared/src/ats.ts for the single
-- mapping used by both apps.
--
-- NOTE: `alter type ... add value` cannot be followed by *use* of the new value
-- in the same transaction. This migration therefore only adds the labels; the
-- tables/triggers that reference them live in the next migration.

alter type public.application_status add value if not exists 'interview' after 'shortlisted';
alter type public.application_status add value if not exists 'offer' after 'interview';

-- Interview Center (Section 5) raises its own notification.
alter type public.notification_type add value if not exists 'interview_scheduled';

-- Vacancy Management (Section 2) reports an "Draft Jobs" metric. `job_status`
-- had no such concept — jobs went straight to 'active' on post. 'draft' is a
-- pre-publication state; because `isVisibleToSeekers()` already requires
-- status = 'active', drafts are hidden from seekers with no other change.
alter type public.job_status add value if not exists 'draft' before 'active';
