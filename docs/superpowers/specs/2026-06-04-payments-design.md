# Payments — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 6 — Payments (employer Free/Pro subscriptions, Stripe-hosted checkout, featured-listing + job-quota gating, payment alerts)
- **Date:** 2026-06-04
- **Status:** Draft — awaiting user review
- **Builds on:** Foundation, Profiles, Jobs, Applications, Notifications. First sub-project to integrate a third-party billing provider. Wires the existing `jobs.is_featured` column (present, ungated) and lights up the deferred "payment & subscription alerts" via the Notifications system.

---

## 1. Scope

### Decisions locked in brainstorming
- **Billing model:** web checkout (no in-app purchase). The app opens Stripe-hosted pages in the system browser; it never handles card data or the Stripe secret key. Chosen for low fees and full control of trials/promos/invoices; acceptable for a B2B/business service.
- **Provider:** **Stripe-only, fully hosted.** Stripe **Checkout** (subscribe + 14-day trial), **Customer Portal** (cancel/change/card/invoices), and **promotion codes** (built-in). We build none of those screens. PayPal deferred.
- **Tiers:** **Free + Pro** (2 tiers). Pro billed monthly **or** yearly (two Stripe prices; yearly discounted).
- **Upgrade UX:** the app's "Plans & billing" screen calls an Edge Function for a hosted URL and opens it in the browser; returns via the `karehan://billing` deep link.

### In scope
- `subscriptions` table mirroring Stripe state (owner-read RLS; webhook-written).
- Three Edge Functions: `create-checkout-session`, `create-portal-session`, `stripe-webhook`.
- DB-enforced gating on `jobs`: Free = max 2 active jobs + no featured; Pro = unlimited + featured allowed.
- Shared `plans.ts` (tier limits + pure policy helpers) with tests.
- Mobile: `useSubscription` hook, `(employer)/billing.tsx` Plans/status screen, featured toggle in `post-job` (Pro-only, DB-enforced) + Featured badge on `JobCard`, "Plans & billing" entry on the employer Profile, and `karehan://billing` deep-link handling.
- Event-driven payment notifications (subscription activated, payment failed, subscription canceled) via the existing notifications + push pipeline.

### Out of scope (deferred → TODO.md)
- **PayPal** as a second provider.
- **Trial-ending reminder** (e.g. 48h before trial end) — needs a scheduled job (pg_cron / scheduled Edge Function), same class as the deferred 48h listing-expiry reminder.
- **Seeker-side payments** (e.g. premium seeker features) — not a V1 concept.
- **Proration UI / dunning emails** beyond what Stripe does on its hosted surfaces.
- **Admin revenue analytics** — belongs to sub-project 7 (Admin dashboard).

---

## 2. Architecture

Stripe is the **source of truth**; our DB holds a mirror kept in sync by one signature-verified webhook. The app calls thin Edge Functions that return hosted URLs and opens them in the system browser.

```
Mobile (employer)                 Edge Functions (Deno)              Stripe
  Plans screen ──upgrade──▶  create-checkout-session ──▶ Checkout (hosted, 14-day trial, promo codes)
  Manage billing ─────────▶  create-portal-session  ──▶ Customer Portal (cancel/change/card/invoices)
        ▲                                                      │
        │ deep link karehan://billing                          │ events
        │                          stripe-webhook  ◀───────────┘
        │                               │ (service role)
        └──── useSubscription ◀──── subscriptions table ◀─ upsert + notifications insert
```

---

## 3. Data model (migration)

### `subscriptions`
Keyed one-per-employer:
- `employer_id uuid primary key references public.employer_profiles(profile_id) on delete cascade`
- `stripe_customer_id text` (nullable until first checkout)
- `stripe_subscription_id text` (nullable)
- `plan text not null default 'free'` — `'free' | 'pro'`
- `status text not null default 'free'` — mirrors Stripe subscription status (`trialing` | `active` | `past_due` | `canceled` | `incomplete` | …) plus the synthetic `'free'` for never-subscribed
- `billing_cycle text` — `'monthly' | 'yearly' | null`
- `current_period_end timestamptz`, `cancel_at_period_end boolean not null default false`, `trial_ends_at timestamptz`
- `updated_at timestamptz not null default now()`

**RLS:** owner `select` only (`employer_id = auth.uid()`). **No client `insert`/`update`/`delete`** — only the webhook writes (service role bypasses RLS). Created **lazily** as a `free` row on first read by the hook (upsert-with-defaults; same pattern as `notification_preferences`).

**Effective plan (the single rule used everywhere):** `pro` when `status in ('trialing','active')`, else `free`. Implemented as the pure helper `effectivePlan(sub)` in shared (§5) and restated in the gating trigger (§4).

### `notification_type` enum — extend
Add `'subscription_activated'`, `'payment_failed'`, `'subscription_canceled'` to the existing enum (`application_received`, `status_update`).

### `notification_preferences` — extend
Add `billing_alerts boolean not null default true`. Push for the three payment types is gated by this flag (§6).

---

## 4. Gating (DB-enforced)

A `before insert or update on public.jobs` trigger `enforce_job_plan_limits()` (`security definer`, `set search_path = public`) reads the employer's effective plan from `subscriptions` (treating a missing row as `free`) and enforces:

- **Free:** `is_featured` must be `false` (raise exception otherwise); and the count of the employer's jobs with `status = 'active'` (excluding the row being updated) must be `< 2` when the new/updated row is `active` (raise exception otherwise).
- **Pro:** no restriction.

Rationale for a trigger (not pure RLS): the active-job **quota** requires counting sibling rows, which RLS `with check` cannot express cleanly; the trigger is the real security boundary so a free user cannot bypass limits by calling the API directly. The numeric limits live in `packages/shared/src/plans.ts` as the app's source of truth and are **deliberately restated** in the trigger SQL (documented duplication; a single small constant set).

Exceptions use clear messages (e.g. `Featured listings require a Pro subscription`, `Free plan allows up to 2 active jobs`) so the app can surface them.

---

## 5. Shared package (`packages/shared/src/`)

- **`plans.ts`** — `PLAN_LIMITS` map: `free = { maxActiveJobs: 2, featuredAllowed: false }`, `pro = { maxActiveJobs: null /* unlimited */, featuredAllowed: true }`. Pure helpers: `effectivePlan(sub: { status: string } | null): 'free' | 'pro'`, `canFeature(plan): boolean`, `activeJobLimit(plan): number | null`. Exported from `index.ts`.
- **`notification-route.ts`** — add cases: the three payment types → `/(employer)/billing`.
- **TDD unit tests** for `plans.ts` (effective-plan mapping across all statuses; limit lookups) and the new `notification-route` cases.

Promo-code validation is **not** built — Stripe handles promotion codes on the hosted Checkout.

---

## 6. Backend — Edge Functions (Deno; mirror the `send-push` pattern)

All three live under `supabase/functions/`. Stripe SDK imported via `esm.sh`. Reuse the existing service-role-client + `Deno.env.get` conventions.

1. **`create-checkout-session`** — verifies the caller's Supabase JWT (from the `Authorization` header) to identify the employer; finds or creates their Stripe customer (stores `stripe_customer_id` on the `subscriptions` row); creates a Checkout Session for the chosen Pro price (`monthly`/`yearly` from the request body), with `subscription_data.trial_period_days: 14`, `allow_promotion_codes: true`, and `success_url`/`cancel_url` = `karehan://billing?status=success|cancel`. Returns `{ url }`. Deployed **with** JWT verification.
2. **`create-portal-session`** — verifies the caller's JWT, looks up their `stripe_customer_id`, creates a Billing Portal session with `return_url = karehan://billing`. Returns `{ url }`. JWT-verified.
3. **`stripe-webhook`** — **no** Supabase JWT (`--no-verify-jwt`); authenticated by Stripe **signature** verification against `STRIPE_WEBHOOK_SECRET` (reads the raw body). Handles `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.paid`, `invoice.payment_failed`. For each, upserts the `subscriptions` row (service role): `plan`, `status`, `billing_cycle`, `current_period_end`, `cancel_at_period_end`, `trial_ends_at`, and inserts a `notifications` row for the employer on meaningful transitions (`subscription_activated` on first active/trialing, `payment_failed` on failed invoice, `subscription_canceled` on delete/cancel-at-period-end). Returns `200 {received:true}` quickly; logs and 500s on handler errors so Stripe retries.

**Secrets (Edge Function env only — never in the app):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`, plus existing `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.

The webhook reuses the notifications insert path, so the **existing** `invoke_send_push` trigger fires for payment notifications automatically (push delivery gated by `billing_alerts` — §3/§7).

---

## 7. Mobile (`apps/mobile`)

- **`src/billing/useSubscription.ts`** — TanStack Query hook (key `["subscription", uid]`, `enabled: !!uid`). Reads the employer's `subscriptions` row; lazily upserts a `free` row if none (throws on error so React Query retries, per the Notifications fix). Exposes `plan`/`status`/`isPro`/`isTrialing`/`currentPeriodEnd`/`cancelAtPeriodEnd`, plus actions:
  - `startCheckout(cycle: 'monthly' | 'yearly')` — `supabase.functions.invoke('create-checkout-session', { body: { cycle } })` → open `url` via `expo-web-browser` / `Linking`.
  - `openPortal()` — `create-portal-session` → open `url`.
- **`app/(employer)/billing.tsx`** — hidden route (`href: null`), entered from Profile. Renders the Plans/status screen: status banner, Monthly/Yearly toggle, Pro card (Start trial / Manage billing depending on state), Free card. Uses the warm-editorial theme with the indigo (employer) accent.
- **`post-job.tsx`** — add a "Feature this listing" toggle bound to `is_featured`, **shown enabled only for Pro** (`canFeature(effectivePlan)`); for Free it renders locked with an upgrade nudge that routes to `/(employer)/billing`. (DB trigger is the real enforcement.) When a Free employer is at the active-job limit, surface the trigger's limit message with an upgrade CTA.
- **`JobCard`** — render a "★ Featured" badge (ochre) when `is_featured`.
- **Profile** — add a "Plans & billing" row linking to `/(employer)/billing`.
- **Deep link** — `karehan://billing` resolves to the billing route; on `status=success` (or focus) invalidate the `["subscription", uid]` query so the banner reflects the new state. Register the `billing` hidden route in `(employer)/_layout.tsx`.
- **Notification settings** — light up a "Billing & payments" toggle bound to `billing_alerts`.

---

## 8. Non-functional / security

- **No secrets in the app.** Stripe secret + webhook secret live only in Edge Function env. The app holds no Stripe key (hosted Checkout/Portal).
- **Webhook authenticity:** signature-verified against `STRIPE_WEBHOOK_SECRET`; raw-body read before parsing. Idempotent upserts (keyed by employer) so duplicate/retried events are safe.
- **RLS:** `subscriptions` is owner-read, never client-written; cross-employer reads impossible (integration-tested). The gating trigger is `security definer` with pinned `search_path`.
- **Gating is server-side:** UI mirrors limits for UX only; the DB trigger prevents bypass.
- **Privacy:** card data never touches our servers (PCI handled by Stripe). We store only non-sensitive mirror fields + Stripe IDs.

---

## 9. Testing

- **Unit (TDD, shared):** `plans.ts` — `effectivePlan` across every status; `canFeature`/`activeJobLimit` per tier. `notification-route` payment cases.
- **Integration (live local Supabase, `@karehan/db-tests`):**
  - Free employer cannot set `is_featured = true` (trigger raises); cannot exceed 2 active jobs; can have 2.
  - A `pro`-status `subscriptions` row (inserted via service role to simulate the webhook) lets the same employer set `is_featured` and exceed 2 active jobs.
  - `subscriptions` is owner-read-only (another user can't read it); client cannot insert/update it.
  - The payment notification path: inserting the relevant `notifications` row reaches the right employer (RLS owner-only), mirroring the Notifications tests.
- **Edge Function / live Stripe:** logic reviewed; the Checkout → webhook → DB-sync → notification flow verified with the **Stripe CLI** (`stripe listen --forward-to …`) + test cards on a dev build (documented, not auto-tested — same approach as device push).

---

## 10. Dependencies & open items

1. **Stripe account** (test mode for dev): create the Pro **Product** with **monthly** + **yearly** Prices; copy the price IDs into Edge Function env. Configure the webhook endpoint → the deployed `stripe-webhook` function URL; copy the signing secret.
2. **Prices are placeholders** in mockups (SAR 149/mo, −20% yearly) — the real amounts are a business decision, set as Stripe Prices.
3. **`expo-web-browser`** (or `Linking`) for opening hosted URLs; deep-link return relies on the existing `karehan` scheme.
4. **Local dev:** Edge Functions via `supabase functions serve`; Stripe events via the Stripe CLI.
5. **Store compliance:** the in-app "Upgrade" deep-link to web checkout carries a minor Apple 3.1.1 risk mitigated by the B2B nature; revisit at App Review (noted in the publishing TODO).

---

## 11. Acceptance criteria

- A Free employer sees the Plans screen with accurate usage, can tap "Start free trial," complete Stripe Checkout in the browser, return via `karehan://billing`, and see their status flip to **Pro (trialing)** — driven by the webhook sync, not a client write.
- A Pro employer can open the Stripe Customer Portal from the app to manage/cancel; cancellation/expiry syncs back to `free` and the UI updates.
- Free employers are blocked (in DB) from featuring listings and from exceeding 2 active jobs, with a clear in-app upgrade path; Pro employers can feature listings (badge shows on the card) and post unlimited jobs.
- Subscription-activated / payment-failed / subscription-canceled produce in-app notifications for the employer (push gated by the `billing_alerts` preference).
- `subscriptions` is strictly owner-read and only webhook-written (RLS — integration-tested).
- Unit tests (`plans`, `notification-route`) + RLS/trigger integration tests pass; `pnpm -r typecheck/lint/test` green; iOS bundle builds. Live Stripe flow verified via Stripe CLI on a dev build (documented).
