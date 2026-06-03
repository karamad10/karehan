# Applications — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 4 — Applications (apply, status tracking, employer inbox, applicant review) — completes the usable core loop
- **Date:** 2026-06-03
- **Status:** Draft — awaiting user review
- **Builds on:** Foundation, Profiles, Jobs. Wires the **Apply** stub on the job-detail screen; reuses the seeker profile hub (read-only) for the applicant view, the `cvs` storage bucket, and the warm-editorial theme + type scale. Fills the `(seeker)/applications.tsx` and `(employer)/applicants.tsx` placeholders.

---

## 1. Scope

### In scope
- **One-tap apply** from a job: uses the seeker's saved profile + CV, with an **optional cover letter**.
- **Status tracking:** `submitted → under_review → shortlisted → rejected → hired`.
- **Seeker Applications** list (status pills, withdraw).
- **Employer Applicants**: the employer's jobs with applicant counts → per-job **inbox** → **applicant profile view** (read-only profile hub + CV preview) with a **status control**.
- **Withdraw** a pending application (hard delete, while `submitted`).
- The **cross-role RLS** that lets an employer read an applicant's profile + CV *only* when that seeker applied to one of the employer's jobs.

### Out of scope (deferred)
- **Applicant notes** (employer private notes) — deferred.
- Status-change **push notification** + job-match alerts → Notifications (5). Status changes persist now.
- Enforced status order, bulk actions, messaging/chat.

---

## 2. Data model (migration)

### `applications`
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `job_id` | uuid → `jobs(id)` on delete cascade | |
| `seeker_id` | uuid → `job_seeker_profiles(profile_id)` on delete cascade | = applicant `auth.uid()` |
| `cover_letter` | text (nullable) | optional |
| `status` | enum `application_status` | `submitted`\|`under_review`\|`shortlisted`\|`rejected`\|`hired` (default `submitted`) |
| `created_at` / `updated_at` | timestamptz | `updated_at` via the existing `set_updated_at` trigger |

**Unique `(job_id, seeker_id)`** — one application per job per seeker. Indexes on `job_id` and `seeker_id`.

---

## 3. Screens

### Seeker
- **Apply screen** — reached from the job-detail Apply button. Shows "Applying to <job> at <company> with your profile + CV", an optional **cover letter** textarea, and **Submit**. If the seeker has **no CV**, show an inline nudge ("Add a CV to strengthen your application") with a link to the CV upload — but **do not block** submitting (decision: CV encouraged, not required).
- **Applications** tab — the seeker's applications (join to jobs): job title, company, **status pill**, applied date; **Withdraw** shown only while `submitted`. Tapping → the job detail.

### Employer
- **Applicants** tab — the employer's jobs, each with an applicant count → tap a job → its **inbox**.
- **Inbox** (per job) — applicant cards (avatar, name, headline, View CV, status pill, applied date). Tapping → applicant profile.
- **Applicant profile** — a **read-only** render of the seeker's profile hub (about, experience, education, skills) + **CV preview** (signed URL), plus a **status control** (the 5 statuses; tapping sets the application status — free transitions, any → any).

### Apply button wiring
[`job-detail.tsx`]: not applied → **Apply** → apply screen; already applied → label shows **"Applied · <status>"** and a **Withdraw** action when still `submitted`.

---

## 4. Cross-role RLS (the crux — migration)

**`applications`:**
- Seeker: `select`/`insert`/`delete` own (`seeker_id = auth.uid()`); the delete (withdraw) policy additionally requires `status = 'submitted'`.
- Employer: `select` + `update` for applications to their own jobs: `exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid())`.
- **Update guard trigger:** a `BEFORE UPDATE` trigger ensures a non-owner (employer) update can only change `status` — `job_id`, `seeker_id`, `cover_letter` are preserved unless `auth.uid() = seeker_id`. (Mirrors the profiles privileged-column guard.)

**Applicant profile read** — add an employer-read `select` policy to each, gated on "this seeker applied to one of my jobs":
`exists (select 1 from public.applications a join public.jobs j on a.job_id = j.id where a.seeker_id = <ROW_OWNER> and j.employer_id = auth.uid())`, where `<ROW_OWNER>` is `profiles.id`, `job_seeker_profiles.profile_id`, `work_experience.profile_id`, `education.profile_id`, `job_seeker_skills.profile_id` respectively. Plus a `skills` read policy for skills linked to such applicants (so custom-skill names render):
`exists (select 1 from public.job_seeker_skills jss join public.applications a on a.seeker_id = jss.profile_id join public.jobs j on a.job_id = j.id where jss.skill_id = skills.id and j.employer_id = auth.uid())`.

**CV access** — add a `storage.objects` `select` policy on the `cvs` bucket:
`bucket_id = 'cvs' and exists (select 1 from public.applications a join public.jobs j on a.job_id = j.id where a.seeker_id::text = (storage.foldername(name))[1] and j.employer_id = auth.uid())`
→ the employer can `createSignedUrl` for the applicant's `{seeker_uid}/cv.pdf`.

> All these policies are **additive** (alongside the existing owner-only policies). They grant employers *read* (and for applications, status *update*) strictly scoped to applicants of their own jobs.

---

## 5. Decisions (settled)
- **CV at apply:** encouraged, not blocked (nudge if missing).
- **Status transitions:** employer may set any of the 5 freely (no enforced order).
- **Withdraw:** hard delete of the seeker's own `submitted` application (frees them to re-apply; clears it from the employer inbox).
- **Apply requires a profile:** the seeker already has a `job_seeker_profiles` row (created at signup); apply works regardless of completeness (the CV nudge is the only prompt).

---

## 6. Components / reuse
- Reuse `JobCard`-style cards, `SectionCard`, `Chip`, `Avatar`, the type scale, and the seeker profile hub layout (extracted to a read-only view component the employer applicant screen can render). A small **StatusPill** component maps status → label + color (Submitted neutral, Under review ochre, Shortlisted emerald tint, Hired emerald, Rejected muted red).
- Hooks: `useApply`/`useMyApplications` (seeker), `useJobApplicants`/`useApplicant` (employer), over TanStack Query.

---

## 7. Non-functional
- **Security:** the cross-role policies are tightly scoped (applied-to-my-job only); the update-guard trigger prevents employers mutating cover letters; CV stays private (signed URLs, scoped policy).
- **Integrity:** unique `(job_id, seeker_id)` blocks duplicate applications; FKs cascade on job/seeker deletion.
- **UX:** optimistic-ish status updates with query invalidation; empty states ("No applications yet" / "No applicants yet").

---

## 8. Testing
- **Unit (TDD):** a `statusMeta(status)` helper (label + variant) and any apply/cover-letter zod.
- **Integration (live local Supabase) — the important coverage:**
  - Seeker applies → row created; **can't apply twice** (unique violation).
  - Employer sees the application for their job + can **read the applicant's** `job_seeker_profiles`/`work_experience`/`education`/skills + CV signed URL; a **different employer cannot**.
  - Employer updates status; the **guard trigger** prevents an employer changing `cover_letter`.
  - Seeker **withdraws** (delete) own `submitted`; cannot delete once `under_review`.
  - A seeker **cannot read** another seeker's application.

---

## 9. Dependencies & open items
1. **Branch base** — sits on the branch with Foundation + Profiles + Jobs (currently `feat-phase-number-2`; user manages git).
2. **Applicant profile view** — extract a read-only version of the seeker profile hub so both the seeker (self) and the employer (applicant) screens render the same content; keep it a shared component to avoid drift.
3. **Notifications hook-in** — when Notifications is built, status changes should emit a push; leave the status-update path easy to tap into.

---

## 10. Acceptance criteria
- A seeker taps Apply on a job, optionally adds a cover letter, submits; the job-detail button then shows "Applied · Submitted"; the application appears in their Applications tab with a status pill.
- The seeker can withdraw while Submitted (it disappears and they can re-apply); cannot apply to the same job twice.
- The employer sees the application in the job's inbox, opens the applicant's full profile + CV, and changes the status through the stages; the seeker's Applications tab reflects the new status.
- A different employer cannot read that application, the applicant's profile, or the CV (RLS — integration-tested); an employer cannot alter an applicant's cover letter.
- New unit tests (status helper) + RLS integration tests pass; `pnpm -r typecheck/lint/test` green; iOS bundle builds.
