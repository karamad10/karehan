# Admin Dashboard — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 7 (final) — Admin dashboard (Next.js `apps/admin`): super-admin moderation, analytics, content management, push broadcasts
- **Date:** 2026-06-04
- **Status:** Draft — awaiting user review
- **Builds on:** all prior sub-projects (Foundation, Profiles, Jobs, Applications, Notifications, Payments). Completes the V1 feature set. First web surface; first use of a service-role backend.

---

## 1. Scope

### In scope (all approved)
- **Auth scaffold:** Supabase email/password login for `admin`-role users; service-role backend; route protection.
- **Analytics overview:** comprehensive DB-derived KPIs + breakdowns + estimated MRR/ARR.
- **Moderation:** Users (suspend/reactivate) and Jobs (hide/unhide, force-close/reopen), each with **server-side search + filters**.
- **Content management:** job categories CRUD; custom-skills review (promote/delete).
- **Push broadcasts:** compose → segment → send (reuses the notifications/push pipeline) + history.

### Out of scope (deferred → TODO.md)
- **Promo codes** — Stripe-hosted; admin links out to the Stripe dashboard (no local promo system).
- **Live Stripe revenue** (real collected $, invoices, churn) — V1 uses DB-derived estimated MRR; real Stripe figures are a fast-follow.
- **Batched broadcast Edge Function** — V1 bulk-inserts notifications (per-row push via the existing trigger); a single batched-Expo function is a scale follow-up.
- **Charts/time-series visualisations** — V1 shows counts + simple breakdown bars (no charting dependency).
- **Admin activity audit log** beyond the `broadcasts` table.
- **Per-application moderation** (flagging individual applications).

---

## 2. Architecture

Next.js 16 **App Router**, Server Components by default; Tailwind CSS + small hand-rolled components (no heavy UI lib). `apps/admin` gains `@karehan/shared` as a workspace dependency (DB `Database` types, role/status enums, plan helpers, the new pure analytics helpers).

**Two Supabase clients** (`apps/admin/lib/`):
- `supabaseServer.ts` — cookie/SSR client via **`@supabase/ssr`**, scoped to the request; reads the logged-in admin's session.
- `supabaseAdmin.ts` — **service-role** client, first line `import "server-only"` so it can never reach the browser bundle. Used by all reads/writes (bypasses RLS server-side).

**Auth/authorization:**
- `middleware.ts` refreshes the Supabase session cookie and redirects unauthenticated requests for protected routes to `/login`.
- `lib/requireAdmin.ts` — server helper used by every dashboard page and every Server Action: resolves the session user via `supabaseServer`, loads `profiles.role`; if not `admin`, `redirect("/login")` (or a 403 page). Returns the admin user on success.
- **All mutations are Server Actions** (`"use server"`) that call `requireAdmin()` first, then use `supabaseAdmin`. The service-role key lives only in server env (`SUPABASE_SERVICE_ROLE_KEY`), never `NEXT_PUBLIC_*`.

**Admin bootstrap:** `admin` is not a signup role, so the first admin is promoted by a one-time SQL `update public.profiles set role='admin' where email='…';` (documented in the admin README). Login itself is ordinary Supabase email/password.

**Why service-role backend (not admin RLS):** the existing `guard_profile_privileged_columns` trigger blocks changing `role`/`status` for anyone except the service role, so suspension *must* run server-side as service role; doing all admin data access this way is simpler and avoids spreading admin policies across every table.

---

## 3. Data model changes (migrations)

1. **Job takedown** — add to `public.jobs`:
   - `hidden_by_admin boolean not null default false`
   - `moderation_reason text` (nullable; optional note shown in the admin UI)
   Amend the public read policy: replace `"read active jobs" ... using (status = 'active')` with `using (status = 'active' and hidden_by_admin = false)` so an admin-hidden job vanishes from the seeker feed and detail (distinct from an employer "close"). Employers still see their own jobs via the existing `"manage own jobs"` policy regardless of `hidden_by_admin` (so they aren't confused into re-posting; the admin reason is the record).
2. **Broadcasts** — add `'broadcast'` to the `notification_type` enum (own migration; value only used at runtime). Create `public.broadcasts` (`id uuid pk`, `title text`, `body text`, `segment text`, `sent_count int`, `created_by uuid references auth.users`, `created_at timestamptz default now()`); RLS: no authenticated policy (service-role only — admins read it via the backend).
3. **Account suspension enforcement (mobile, small):** no schema change — `profiles.status` already has `active|suspended`. The mobile `AuthProvider` additionally selects `status`; if `suspended`, the `Guard` routes to a minimal "Account suspended" screen and blocks the app. Without this, suspension has no effect.

No schema change for users/categories/skills — the service-role backend writes them directly.

---

## 4. Backend — Server Actions (all `requireAdmin`-gated)

- **Users:** `suspendUser(id)` / `reactivateUser(id)` → set `profiles.status`.
- **Jobs:** `hideJob(id, reason?)` / `unhideJob(id)` → set `hidden_by_admin`; `closeJob(id)` / `reopenJob(id)` → set `status`.
- **Content — categories:** `createCategory(name)` / `renameCategory(id, name)` / `deleteCategory(id)` (guard: block delete if any job references the category name; surface a clear error). Maintains `name_normalized`.
- **Content — skills:** `promoteSkill(id)` (set `is_custom=false`) / `deleteSkill(id)` (only custom; block if referenced by `job_seeker_skills`/`job_skills`, or reassign — V1: block with a clear message).
- **Broadcasts:** `sendBroadcast({title, body, segment})` — resolve target `user_id`s for the segment (`all` | `seekers` | `employers`, via `profiles.role`), **bulk-insert** `notifications` rows (`type='broadcast'`) through `supabaseAdmin`; the existing `invoke_send_push` pg_net trigger fans out push (no new Edge Function). Insert a `broadcasts` audit row with `sent_count`. (Locally the push trigger no-ops without the GUCs; in-app notifications still appear.)

Each action validates input (zod) and `revalidatePath` the relevant page.

---

## 5. Analytics (Overview) — comprehensive, DB-derived

A read-only aggregate query set (run server-side with the service-role client) feeding KPI cards + breakdown bars. Metrics:

- **Users:** total; by role (seekers, employers); new in last 7d / 30d; suspended count.
- **Jobs:** total; active / paused / closed; featured count; admin-hidden count; new in last 7d.
- **Applications:** total; last 7d; breakdown by status (submitted / under_review / shortlisted / rejected / hired).
- **Subscriptions:** Pro vs Free employers; status breakdown (trialing / active / past_due / canceled); `cancel_at_period_end` count.
- **Revenue (estimated):** **MRR** = (active+trialing monthly-Pro × monthly price) + (active+trialing yearly-Pro × yearly price ÷ 12); **ARR** = MRR × 12. Prices come from admin env constants (`ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`) with documented defaults (placeholders until real Stripe prices are set).

**Pure helpers live in `@karehan/shared`** (`admin-metrics.ts`: `estimateMrr(subs, prices)`, `summarizeByStatus(rows, key)`, etc.) so the math is unit-tested there; the admin pages just fetch rows and call them. No charting library — counts + CSS breakdown bars.

---

## 6. Pages (App Router)

- **`/login`** — email/password form → sets the SSR session cookie; on success redirect to `/`. Non-admins who authenticate are signed out with a "not authorized" message.
- **`/(dashboard)`** layout — sidebar (Overview · Users · Jobs · Content · Broadcasts) + admin identity/sign-out. Wrapped by `requireAdmin()`.
  - **`/` Overview** — KPI cards (incl. estimated MRR) + breakdown panels (§5) + quick "recently new/flagged jobs" and "recent users" tables linking to the full pages.
  - **`/users`** — server-rendered table with **search** (`?q=` over name/email) + **filters** (`?role=`, `?status=`); pagination (`?page=`). Row → user detail (profile summary; their jobs/applications/subscription) with suspend/reactivate.
  - **`/jobs`** — table with **search** (`?q=` over title/employer) + **filters** (`?status=`, `?featured=`, `?hidden=`); pagination. Row → job detail (employer, applicant count, fields) with hide/unhide + close/reopen.
  - **`/content`** — categories list with inline create/rename/delete; custom-skills review list with promote/delete.
  - **`/broadcasts`** — compose form (title, body, segment select) showing the resolved recipient count before send; below, a history table from `broadcasts`.

Search/filters are **server-side** via `searchParams` (no client data fetching); inputs submit to the same route with updated query params.

---

## 7. Non-functional / security

- **Service-role key is server-only** (`import "server-only"`, non-public env). Browser never receives it.
- **Every page + action gated by `requireAdmin()`**; `middleware` blocks unauthenticated access. A non-admin session cannot reach dashboard data (server checks role before any query).
- **Input validation** (zod) on all Server Actions; destructive actions (delete category/skill, suspend) confirm in the UI.
- **Moderation is reversible** (suspend↔reactivate, hide↔unhide, close↔reopen); no hard deletes of user content in V1.
- **Least-surprise feed impact:** hiding a job removes it from the public feed via the amended RLS policy (single source of truth), not via app-side filtering.

---

## 8. Testing

- **Unit (TDD, `@karehan/shared`):** `admin-metrics.ts` — `estimateMrr` across plan/cycle/status mixes; status-summarizer helpers; the segment→role mapping for broadcasts.
- **Integration (live local Supabase, `@karehan/db-tests`):**
  - Amended jobs RLS: an `hidden_by_admin = true` active job is **excluded** from a normal authenticated read but still visible to its owner.
  - Service-role can set `profiles.status='suspended'` and `jobs.hidden_by_admin=true` (simulating the admin backend), while a normal authenticated client cannot (the privileged-column guard / missing policy blocks it).
  - Broadcast: bulk-inserting `notifications` of `type='broadcast'` for a segment reaches the right users (RLS owner-only read holds).
- **Admin app gates:** `pnpm --filter @karehan/admin typecheck` + `lint` + `next build` must pass (the app currently has no jest runner; pure logic is tested in shared). A minimal smoke: build succeeds and the login page renders.
- **Whole repo:** `pnpm -r typecheck/lint/test` green; mobile iOS bundle still builds (the suspension-enforcement change).

---

## 9. Dependencies & open items

1. **New admin deps:** `@supabase/supabase-js`, `@supabase/ssr`, `tailwindcss` (+ postcss/autoprefixer), `zod`, `@karehan/shared` (workspace), `server-only`.
2. **Admin env (`apps/admin/.env.example`):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (login/session), `SUPABASE_SERVICE_ROLE_KEY` (server-only), `ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`.
3. **First admin** promoted via SQL (documented). 
4. **Local dev:** `pnpm --filter @karehan/admin dev` against local Supabase; service-role key from `supabase status`.
5. **Deploy:** Vercel; set the three Supabase envs + price constants. Push broadcasts deliver to devices only once the push GUCs (`app.send_push_url`/`app.send_push_key`) are configured (same as Notifications); in-app broadcast notifications work regardless.

---

## 10. Acceptance criteria

- An `admin`-role user can log in at `/login`; a non-admin cannot reach any dashboard page or data (server-enforced).
- **Overview** shows accurate DB-derived counts (users by role, jobs by status, applications by status, subscriptions by status) and an estimated MRR/ARR from active Pro subs × configured prices.
- **Users** and **Jobs** pages support server-side search + filters + pagination; an admin can suspend/reactivate a user and hide/unhide or close/reopen a job, with changes reflected immediately.
- Hiding a job removes it from the seeker feed/detail (RLS), and a suspended user is blocked in the mobile app (routed to the suspended screen).
- **Content:** admin can add/rename/delete categories (delete blocked when in use) and promote/delete custom skills (delete blocked when referenced).
- **Broadcasts:** admin composes and sends to a segment; recipients get an in-app notification (and push when GUCs are set); the send is recorded in `broadcasts` history.
- All moderation actions run as service-role behind `requireAdmin()`; the service-role key is never exposed to the browser.
- Unit tests (`admin-metrics`) + integration tests (hidden-job RLS, service-role-only writes, broadcast delivery) pass; `pnpm -r typecheck/lint/test` green; `next build` succeeds; mobile iOS bundle builds.
