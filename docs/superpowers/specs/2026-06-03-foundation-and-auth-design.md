# Foundation & Auth — Design Spec

- **Project:** Karehan (working name) — dual-sided recruitment marketplace (NaukriGulf-style)
- **Sub-project:** 0 + 1 — Foundation & Authentication (first of the V1 build order)
- **Date:** 2026-06-03
- **Status:** Draft — awaiting user review
- **Source:** `Recruitment_App_Scope_of_Work.docx` (V1.0, 3 June 2026)

---

## 1. Program context (the whole V1)

This spec covers **only the first sub-project**. The full V1 is committed scope, built in this order — each sub-project gets its own spec → plan → implementation cycle:

| # | Sub-project | First usable build target |
|---|-------------|---------------------------|
| **0+1** | **Foundation & Auth** ← *this spec* | |
| 2 | Profiles (seeker + employer, CV) | |
| 3 | Jobs (post + search/detail/bookmark) | |
| 4 | Applications (apply + status + inbox) | 🎯 first usable core loop |
| 5 | Notifications (push + centre + prefs) | |
| 6 | Payments (Stripe/PayPal web, plans, trial) | |
| 7 | Admin dashboard (Next.js) | can overlap |

### Locked cross-cutting decisions
- **Stack:** Expo / React Native (TypeScript) apps · Supabase backend (Auth, Postgres + RLS, Storage, Realtime) · Next.js admin on Vercel · serverless glue on Vercel functions + Supabase Edge Functions.
- **Payments:** Stripe + PayPal only (no Apple IAP / Google Play Billing). **Web checkout** — employers subscribe in-browser; the app deep-links out. Keeps us clear of Apple/Google in-app-billing rules. Job seekers are free.
- **Employer bank-account details:** removed entirely from scope.
- **Employer verification:** business-email-domain badge **and** tax/trade-license are *optional* profile-strength boosters, not gates.
- **Confidential / anonymous vacancies:** deferred to post-V1. Everything is identity-based.
- **Job moderation:** posts go live immediately; moderated reactively (removed ASAP if violating).
- **Onboarding walkthrough:** deferred (Nice-to-Have); ship straight to role selection.
- **Roles:** one role per account for V1 (locked at signup); multi-role/switching deferred.
- **Market / region:** Gulf / GCC. Host Supabase in the nearest available region; design for GCC data rules + GDPR-grade account deletion.

---

## 2. Scope of this sub-project

### In scope
1. **Monorepo + project skeleton** — Expo app, Next.js admin, shared package, CI.
2. **Supabase project** — schema for the identity foundation (`profiles` + role extensions), Row-Level Security policies, Storage buckets provisioned.
3. **Design system** — token-based theme (colours, typography, spacing, core components) seeded from the provided brand assets.
4. **Authentication** — role selection, email/password signup + login, Google + Apple social login, email verification, password reset.
5. **Role-based navigation shells** — seeker tab bar and employer tab bar (empty screens), shared header with notifications-bell placeholder.
6. **Session & route guarding** — unauthenticated → auth stack; authenticated → role-based app; unverified-email handling.

### Out of scope (built by later sub-projects)
- Profile detail content (experience, education, skills, CV upload, company profile fields beyond what identity needs).
- Job posting, search, applications, notifications delivery, payments, admin dashboard features.
- The onboarding walkthrough carousel.

---

## 3. Architecture

Four layers (approved):

1. **Clients** — one Expo/React Native codebase → iOS + Android; Next.js admin (web, Vercel).
2. **Backend — Supabase** — Auth (email/password, Google, Apple, email verification, reset), Postgres + Row-Level Security, Storage (CVs, logos, photos), Realtime.
3. **Serverless glue** — Vercel functions + Supabase Edge Functions for payment webhooks, push sending, scheduled jobs. *(Foundation provisions the deployment targets; logic arrives with later sub-projects.)*
4. **External** — Stripe/PayPal (web checkout, employers), Expo Push, Apple/Google sign-in.

Clients talk to Supabase via the JS SDK; access is governed by Row-Level Security, so each user only ever sees what their role permits. Admin/moderation operations run through the Next.js admin app, not the mobile client.

### Repository structure (pnpm workspaces monorepo)
```
karehan/
├─ apps/
│  ├─ mobile/        # Expo (React Native, TS) — seeker + employer
│  └─ admin/         # Next.js (web) — super admin
├─ packages/
│  └─ shared/        # TS types, generated Supabase DB types, supabase client factory, zod schemas
├─ supabase/         # migrations, RLS policies, seed data, edge functions
└─ docs/superpowers/specs/
```

### Library choices
- **Routing:** Expo Router (file-based) in mobile; Next.js App Router in admin.
- **Server state:** TanStack Query over the Supabase client.
- **Forms & validation:** react-hook-form + zod (zod schemas shared via `packages/shared`).
- **Styling/theme:** token-based design system seeded from brand assets.
- **Auth session:** Supabase Auth with secure token storage (expo-secure-store on device).

---

## 4. Data model (identity foundation)

Structure **B** — shared base + role extensions (approved).

### `profiles` (1:1 with `auth.users`)
| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid PK | = `auth.users.id` |
| `role` | enum | `job_seeker` \| `employer` \| `admin` |
| `email` | text | mirrored from auth for convenience |
| `full_name` | text | |
| `avatar_url` | text | nullable |
| `onboarding_completed` | bool | default false |
| `status` | enum | `active` \| `suspended` (admin-controlled) |
| `created_at` / `updated_at` | timestamptz | |

### `job_seeker_profiles` (1:1, where role = job_seeker)
`profile_id` PK/FK → `profiles.id`; `location`, `phone`, `headline`, `bio`, `cv_url`, `completeness_pct`. *(Experience/education/skills tables added in the Profiles sub-project.)*

### `employer_profiles` (1:1, where role = employer)
`profile_id` PK/FK → `profiles.id`; `company_name`, `logo_url`, `industry`, `size`, `website`, `hq_location`, `email_domain_verified` (bool), `license_verified` (bool).

### Row-Level Security (foundation policies)
- A profile row is readable/writable only by its owner (`auth.uid() = id`), with role-appropriate exceptions added later (e.g. employers can read seeker profiles that applied to them — defined in the Applications sub-project).
- `admin` role bypasses via policy for moderation (admin actions primarily through the Next.js admin using a service context).
- On signup, a trigger creates the matching `profiles` row (and the correct extension row) using the role chosen at role-selection.

### Storage buckets (provisioned now, populated later)
`avatars`, `cvs`, `company-logos` — with per-owner access policies.

---

## 5. Authentication flows

### First-time user
`App launch → Role selection (Job Seeker | Employer) → Sign up`
- **Email + password** → **email verification required** before reaching core features → role-based home.
- **Google / Apple** → email pre-verified by provider → role-based home directly.
- Role chosen at selection is persisted and written to `profiles.role` on account creation.

### Returning user
`Login (email/password or Google/Apple) → verified? → role-based home`
- If email unverified: prompt + resend verification link.
- **Forgot password:** email reset link → set new password → login.

### Notes / constraints
- **Apple Sign-In is included** — Apple requires it whenever another social login (Google) is offered. Required for App Store approval.
- Passwords hashed by Supabase Auth (bcrypt); JWT-based sessions (satisfies the security NFR).
- Social provider apps (Google OAuth client, Apple Service ID) must be registered — see Dependencies.

---

## 6. Role-based navigation (shells)

After authentication, role determines the entire navigation tree (one codebase, two apps):

- **Job Seeker tabs:** 🔍 Jobs · 🔖 Saved · 📄 Applications · 👤 Profile
- **Employer tabs:** 📊 Dashboard · 📋 My Jobs · 👥 Applicants · 🏢 Profile
- Both: shared header with 🔔 notifications-bell placeholder.
- Employer billing/subscription entry point lives under Profile and deep-links to web checkout.
- Admin uses the separate Next.js web app (not in the mobile tab nav).

The foundation ships these as **empty, navigable shells**; later sub-projects fill each tab.

---

## 7. Non-functional alignment

- **Security:** HTTPS/TLS everywhere (Supabase default), bcrypt passwords + JWT sessions via Supabase Auth, RLS as the authorization backbone, secrets in env (never in the client bundle).
- **Scalability:** Postgres + Supabase comfortably supports the 100k-user target without re-architecture.
- **Data privacy (GDPR + GCC):** account-deletion path that removes the auth user, profile rows, and owned storage objects (cascade + storage cleanup). Region hosted near the Gulf.
- **Accessibility (WCAG 2.1 AA):** components support font scaling / Dynamic Type, sufficient contrast, and accessible labels from the start.
- **Offline handling:** graceful, user-friendly errors when the device is offline (TanStack Query error/empty states).
- **Performance:** launch < 3s, core API responses < 1.5s — informs keeping the foundation lean.

---

## 8. Testing & CI

- **TDD** throughout: unit tests for auth logic, schema validation (zod), RLS policy tests (Supabase), and component tests (React Native Testing Library).
- **CI:** GitHub Actions — install, lint, typecheck, test on every PR.
- **Native builds:** EAS Build for iOS/Android binaries; OTA updates via EAS Update.

---

## 9. Dependencies & open items

1. **Brand assets** (logo, colours, typography) — stated ready; needed to seed the design system. Please provide.
2. **Supabase region** — confirm nearest available region to the Gulf at project creation (UAE if available, else Mumbai).
3. **Social provider registration** — Google Cloud OAuth client + Apple Developer Service ID / key (needs the Apple Developer account).
4. **Apple Developer + Google Play** accounts — required for builds/submission (later, but provisioning early avoids blocking).
5. **Product name** — "Karehan" is a working name; confirm or replace.

---

## 10. Acceptance criteria (definition of done for this sub-project)

- A new user can pick a role, sign up by email, verify their email, and land in the correct role-based app.
- A new user can sign up / log in with Google and Apple and land in the correct role-based app.
- A returning user can log in; an unverified email user is prompted to verify.
- A user can reset a forgotten password end-to-end.
- `profiles` + role-extension rows are created correctly on signup and protected by RLS (verified by tests).
- Both role-based tab shells render and navigate; notifications-bell placeholder present.
- Monorepo builds; CI (lint/typecheck/test) passes; the app runs on iOS and Android via Expo.
- An account-deletion path removes the user and all owned data.
