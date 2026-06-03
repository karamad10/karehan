# Jobs — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 3 — Jobs (posting, search & filters, detail, bookmarks, featured, expiry)
- **Date:** 2026-06-03
- **Status:** Draft — awaiting user review
- **Builds on:** Foundation & Auth + Profiles. Reuses `employer_profiles` (job owner + company snippet), the `skills` table + `add_or_link_skill` RPC (required skills), the warm-editorial theme, and the seeker **Jobs**/**Saved** + employer **My Jobs**/**Dashboard** tab placeholders.

---

## 1. Scope

### In scope
- **Employer:** create / edit / pause / close a job; **My Jobs** management list; a listings summary on the Dashboard.
- **Seeker:** browse the **job feed**; **search + filter** (keyword, category, employment type, location mode, salary, date posted); **job detail** (full listing + company snippet + Save + Apply); **bookmark** jobs → **Saved** tab.
- **Featured** listings: `is_featured` column + sort-to-top (manual/out-of-band now; paid-plan gating arrives with Payments).
- **Expiry:** listings past their `application_deadline` are excluded from search (computed).
- **Type scale:** add the canonical 6-step size scale to the theme tokens.

### Out of scope (deferred)
- **Apply** action itself — the button is a **stub** here; wired in the Applications sub-project (4).
- Featured **self-serve toggle** / paid-plan gating → Payments (6).
- Job-expiry **push notification** + job-match alerts → Notifications (5).
- Admin job-listing moderation + category management → Admin (7).
- Confidential / anonymous vacancies (deferred earlier).
- "Similar jobs", rich-text descriptions (descoped during brainstorming — plain multi-line text).
- Postgres full-text search (V1 uses `ilike`; full-text is a later enhancement).

---

## 2. Type scale (theme addition)

Add a canonical size scale to `apps/mobile/src/theme/tokens.ts` (additive — keeps existing `font.{sm,md,lg,xl}` so Profiles components keep compiling):
```
font.size = { display: 24, lg: 18, title: 16, body: 14, meta: 12, micro: 11 }
```
Jobs screens use only these six. (Aligning the existing `Text`/`Display` defaults to this scale is a minor follow-up.)

---

## 3. Data model (migrations)

### `jobs`
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | |
| `employer_id` | uuid → `employer_profiles(profile_id)` on delete cascade | = the employer's `auth.uid()` |
| `title` | text not null | |
| `category` | text | references the seeded category list (by name) |
| `employment_type` | enum `employment_type` | `full_time` \| `part_time` \| `contract` \| `freelance` |
| `location_mode` | enum `location_mode` | `on_site` \| `remote` \| `hybrid` |
| `location_text` | text | city/country |
| `salary_min` / `salary_max` | int (nullable) | optional |
| `salary_currency` | text (nullable) | e.g. AED/SAR/USD |
| `salary_period` | text (nullable) | e.g. month/year |
| `description` | text | plain multi-line |
| `application_deadline` | date | |
| `status` | enum `job_status` | `active` \| `paused` \| `closed` (default `active`) |
| `is_featured` | bool | default false |
| `created_at` / `updated_at` | timestamptz | `updated_at` via trigger (reuse `set_updated_at`) |

Indexes: `employer_id`; a composite/search-friendly index on `(status, application_deadline, created_at)`; index on `category`.

### `job_skills`
`(job_id uuid → jobs on delete cascade, skill_id uuid → skills on delete cascade)`, PK `(job_id, skill_id)`. Reuses the `skills` table; custom required-skills go through `add_or_link_skill` (already exists).

### `job_bookmarks`
`(seeker_id uuid → job_seeker_profiles(profile_id) on delete cascade, job_id uuid → jobs on delete cascade)`, PK `(seeker_id, job_id)`, `created_at`. Powers the **Saved** tab.

### `job_categories`
`id`, `name`, `name_normalized unique`. Seeded with a starter list (~20: Engineering, Design, Product, Sales, Marketing, Finance, HR, Operations, Customer Service, Healthcare, Education, Legal, Logistics, Hospitality, Construction, Admin, Data, Security, Retail, Other). Admin-managed editing later.

---

## 4. Lifecycle

Posts go **live immediately** on create (no draft — per the moderation decision: live now, moderated reactively). `status` transitions: `active` ⇄ `paused` (hidden from search), `active`/`paused` → `closed` (filled, terminal). **Expired** is *computed* (`application_deadline < current_date`) — excluded from the seeker feed/search but still visible to the owning employer in My Jobs (labeled "Expired"). Auto-removal + the employer reminder push are deferred to Notifications.

---

## 5. Screens

### Seeker
- **Job feed** (Jobs tab) — approved layout: search bar, Filters entry + active-filter chips, job cards (logo, title, company·location, type·mode·salary, category, posted/closes, bookmark, featured label). Featured first.
- **Filter sheet** — category, employment type, location mode, salary range, date posted; apply/clear.
- **Job detail** — full listing, company snippet (from `employer_profiles`), required-skill chips, **Save** toggle, **Apply** (stub: disabled / "coming soon").
- **Saved tab** — bookmarked jobs (same card), unsave.

### Employer
- **Post / Edit job** — form (title, category picker, employment type, location mode + text, optional salary range, description, deadline, required skills via the skills search/add). No featured toggle (see §6).
- **My Jobs** — list of own jobs with status badges + actions: edit, pause/resume, close. Includes expired (labeled).
- **Dashboard** — a summary card (active listings count, etc.) linking to My Jobs.

All screens use the warm-editorial theme (employer = indigo accent, seeker = emerald) and the §2 type scale.

---

## 6. Search & filters

Server-side via the Supabase client: base query = `jobs` where `status='active'` AND `application_deadline >= current_date`, ordered `is_featured desc, created_at desc`. Keyword → `ilike` on `title`/`description`. Filters → equality/range on `category`, `employment_type`, `location_mode`, `salary_min/max`, and `created_at` (date posted window). A small pure **query-builder** module composes the filter object (unit-tested). Full-text search is a later enhancement.

---

## 7. Featured

`is_featured` column + the sort exist now. The **post/edit form does not expose a self-serve toggle** — featuring is set out-of-band (admin/DB) until Payments wires it to paid plans. This matches "employers on paid plans mark listings featured" without giving away free featuring.

---

## 8. RLS

- **`jobs`:** authenticated `SELECT` where `status = 'active'` (seekers browse — app additionally filters expired by deadline); employer full access to own rows (`employer_id = auth.uid()`) for all statuses (so My Jobs shows paused/closed/expired).
- **`job_skills`:** authenticated `SELECT` (jobs are public); insert/delete only by the owning employer (job's `employer_id = auth.uid()`).
- **`job_bookmarks`:** owner-only (`seeker_id = auth.uid()`).
- **`job_categories`:** authenticated `SELECT`.
- **`employer_profiles` (addition):** add an authenticated `SELECT` policy so the job feed/detail can show the **company snippet** (name, logo, industry, size, website, description). The row includes contact columns; the seeker UI surfaces only public fields — a public-only column view is a later refinement if contact privacy becomes a concern.

---

## 9. Non-functional
- **Security/RLS** as above; employers can never edit another employer's job (integration-tested).
- **Performance:** indexed search columns; the feed paginates (range-based) for large result sets.
- **Accessibility & theme:** consistent with the established system; the §2 type scale keeps hierarchy clean.
- **Offline/empty states:** graceful "no jobs match" / loading states.

---

## 10. Testing
- **Unit (TDD):** the search/filter query-builder (filters → query params), the expiry/active status helper (`isExpired(deadline)`, `isVisibleToSeekers(job)`), zod schema for the post-job form.
- **Integration (live local Supabase):** seeker can read active jobs but not another employer's `paused`/`closed`; employer can CRUD only own jobs + own `job_skills`; bookmarks isolated per seeker; seeker can read `employer_profiles` company snippet.

---

## 11. Dependencies & open items
1. **Branch base** — implementation sits on the branch with Foundation + Profiles (currently `feat-phase-number-2`; user manages git).
2. **Category seed list** — finalize the ~20 starter categories (admin editing later).
3. **Apply stub** — coordinate the exact stub behavior with the Applications sub-project so it's trivial to wire later (a single navigation target).

---

## 12. Acceptance criteria
- An employer can post a job (all fields incl. required skills + deadline), see it in My Jobs, edit it, pause/resume it (disappears/reappears in the seeker feed), and close it.
- A seeker sees active, non-expired jobs in the feed with featured first; can search by keyword and filter by category/type/location/salary/date; opens a detail page with the company snippet + skill chips; saves/unsaves a job (appears in Saved); the Apply button is present but stubbed.
- Expired jobs (past deadline) drop out of the seeker feed but remain (labeled) in the employer's My Jobs.
- RLS holds (integration tests green): no cross-employer job edits; bookmarks isolated; company snippet readable.
- New unit tests (query-builder, expiry helper, post-job zod) pass; `pnpm -r typecheck/lint/test` green.
