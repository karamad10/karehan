# Employer app spec — implementation status

Tracks `employer-mobile-app.md` against the code, as of **2026-08-30**.
Legend: **Built** · **Partial** · **Not built**.

## Section by section

| # | Section | Status | Notes |
|---|---|---|---|
| — | Welcome / dashboard summary | **Built** | Time-of-day greeting + four tiles, each deep-linking. Composed client-side; there is no `GET /dashboard/summary`. |
| 1 | Talent Search | **Built** | Search + org-scoped **Saved Searches** and **CV Folders** (`candidate_searches`, `cv_folders`). Placed on their own screen rather than as filter tabs — a tab strip above a candidate list leaves room for neither on a phone. |
| 2 | Vacancy Management | **Built** | All four metrics + Create/Edit/Duplicate/Close/View Applicants. "Draft" required a new `job_status` value. |
| 3 | ATS | **Built** | Five tappable bubbles → stage-filtered board. Required `interview` + `offer` enum values. |
| 4 | AI Recruiter Assistant | **Built** | All four generators (`ai-recruiter-assist` edge function): job description, candidate summary, interview questions, offer letter. Candidate Ranking is the pre-existing TalentAi matching. Credits charged **server-side before generation**, so a failed charge means nothing is produced. |
| 5 | Interview Center | **Built** | Scheduling, today/7-day list, candidate notification, and the evaluation form. Meeting links are **provider-agnostic** by decision — the app stores and opens any Teams/Meet/Zoom URL rather than creating meetings through a vendor API. |
| 6 | Assessment Center | **Built** | **Provider-agnostic by decision.** A template is a name, kind, provider label, and launch URL; `{token}` is replaced with the assessment id at handoff. Results arrive by webhook. Adding a vendor is a row, not a release. |
| 7 | Employer Branding | **Built** | Career page is a **public web route** (`apps/admin/app/careers/[slug]`) — a candidate reading it is not logged in. Employee Stories and Corporate Videos are managed in-app via `company_media`. Videos are YouTube/Vimeo URLs, validated against a host allowlist; Supabase Storage serves files but does not transcode, so hosting video here would ship an unplayable feature. |
| 8 | Subscription & Credits | **Built** | Four animated SVG dial gauges. Balances are org-wide and read-only to clients; only `consume_credit()` mutates them, and it now also checks the caller's role. ⚠ **Allowance numbers still need pricing sign-off** — they live in a table, not code. |
| 9 | Account Settings | **Built** | Full flat list. **Users & Permissions** is implemented as a five-role organization model (below). Integrations remains disabled — no provider to integrate. |
| — | Premium Modules | **Built as designed** | Locked with padlock + upsell sheet, feature-flagged per tier. Always locked, because no tier above `pro` exists yet. |

## The organization model

Section 9 rewrote the ownership model underneath everything else, so it landed first.

**The key decision:** `organizations.id` **is** the existing `employer_profiles.profile_id`. Every `employer_id` already stored on jobs, subscriptions, credits, interviews and invites is therefore already a valid organization id — no column was re-keyed and no row rewritten. Only the access rule changed, from `= auth.uid()` to a membership + permission test. The alternative (adding `organization_id` everywhere and backfilling) would have touched every table, query, and index for the same result.

Roles: **Owner** (everything), **Admin** (all but deleting the org), **Recruiter** (hiring, no members/billing), **Hiring Manager** (assigned jobs only, via `job_assignments`), **Viewer** (read-only).

The permission matrix lives in `public.role_permissions` — a table, so changing who can do what is a data change. `packages/shared/src/org-roles.ts` mirrors it for UI gating only and is explicitly **not** the authority.

Guard rails: a trigger refuses to remove or demote an organization's last owner (otherwise it becomes permanently unadministrable), and only an owner can mint another owner.

## Migrations added

| Migration | What it adds |
|---|---|
| `20260829120000_ats_stages.sql` | `application_status` += interview, offer; `job_status` += draft; `notification_type` += interview_scheduled |
| `20260829121000_interviews.sql` | `interviews` + `interview_feedback`, RLS, candidate notification trigger |
| `20260829122000_employer_credits.sql` | Credit allowances, balances, `sync_employer_credits()`, `consume_credit()` |
| `20260829130000_organizations.sql` | Organizations, members, roles, permission matrix, job assignments, backfill, RLS rewrite |
| `20260829131000_org_scoped_writes.sql` | Re-points interviews/notes/credits writes at the org; adds permission checks to credit spending |
| `20260829132000_talent_search_and_assessments.sql` | Saved candidate searches, CV folders, assessment templates + assessments |
| `20260829133000_branding_and_invites.sql` | `company_media`, career-page columns + public read, `company-media` bucket, org invitations + `accept_organization_invite()` |

⚠ **Applied and exercised locally only** (as of 2026-08-30 — the app runs against
the local stack with this schema). Before production, apply to hosted and
exercise the RLS paths — particularly the **hiring-manager narrowing**
(`job_assignments`), which is the one policy that silently returns *fewer* rows
rather than erroring when it is wrong. Tracked as item 7 in
[`NEXT_STEPS.md`](../../NEXT_STEPS.md).

## Notable decisions

- **Credits are charged before generation, as the caller.** The edge function uses a JWT-scoped client so `consume_credit()` resolves the right organization and refuses a role without `ai.use`. Charging afterwards would let an empty balance still produce output.
- **AI output is always a draft.** No generator writes to a job, application, or message.
- **Prompts constrain what the model may infer.** The candidate-summary and interview-question prompts forbid reasoning from age, gender, nationality, religion, or marital status; the offer-letter prompt forbids inventing terms and leaves `[PLACEHOLDER]` instead.
- **Model ids are centralized** in `_shared/ai.ts` (`TEXT_MODEL`, `CHEAP_MODEL`) and bumped from `claude-opus-4-8` to `claude-opus-5`.
- **Colour.** The spec names literal colours; each maps to the semantic token with the matching role so the palette survives dark mode and both role themes.
- **The lifecycle rail** is a per-card stage label, not a left-edge rail — on a phone that column is the back-swipe gesture area.

## Still open

1. Credit allowances per plan, and the cost of each AI feature (placeholders).
2. Whether a tier above `pro` exists, and which premium modules it unlocks.
3. Integrations (Section 9) — no provider chosen.
4. Assessment result webhook: the table and `provider_ref` are ready; the receiving endpoint is written per-vendor once one is chosen.
5. ~~Org invitations are created but no email is sent yet.~~ **Done** —
   `20260829150000_organization_invite_email.sql` wires `email_organization_invite()`
   to `organization_invites`, and the Resend key, `SEND_EMAIL_SECRET`, and the
   `app.send_email_url` / `app.send_email_key` vault secrets were configured on
   2026-08-30 (SPF and DMARC published the same day). The trigger is a deliberate
   no-op when those settings are absent, so it degrades quietly rather than
   failing the insert.
