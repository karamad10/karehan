# Foundation & Auth — Build Status & Follow-ups

- **Date:** 2026-06-03
- **Branch:** `feat/foundation-auth` (all work **uncommitted** in the working tree, per commit hold)
- **Spec:** `docs/superpowers/specs/2026-06-03-foundation-and-auth-design.md`
- **Plan:** `docs/superpowers/plans/2026-06-03-foundation-and-auth.md`

## What's built (all 29 plan tasks + set-new-password)

- **Monorepo** (pnpm workspaces): `apps/mobile` (Expo SDK 56 / Expo Router / TS), `apps/admin` (Next.js 16 skeleton), `packages/shared` (roles, zod schemas, generated DB types, typed Supabase client factory), `supabase/` (migrations + integration tests).
- **Design system:** token theme (`src/theme`) + core UI (`Button`, `Input`, `Text`, `Screen`, `NotificationBell`). Brand tokens are placeholders — one file (`src/theme/tokens.ts`) to swap when assets arrive.
- **Supabase backend:** `profiles` + `job_seeker_profiles` + `employer_profiles`; `handle_new_user` signup trigger; owner-only RLS; storage buckets (`avatars`, `company-logos`, `cvs`); `delete_own_account` RPC (GDPR).
- **Auth:** `AuthProvider` (status machine via `deriveStatus`), route guard (`routeForStatus`), screens — role selection, sign-up (email/pw), login, forgot-password, **set-new-password**, verify-email; Google/Apple social sign-in scaffolding.
- **Navigation shells:** seeker tabs (Jobs/Saved/Applications/Profile) + employer tabs (Dashboard/My Jobs/Applicants/Profile), notifications-bell placeholder.
- **CI:** `.github/workflows/ci.yml` (lint/typecheck/test).

## Verification (all green, exit 0)

- `pnpm -r typecheck` ✓ · `pnpm -r lint` ✓ · `pnpm -r test` ✓ — **31 unit tests** (shared 6, mobile 25)
- DB integration (`@karehan/db-tests`, live local stack): **2/2** — signup trigger + RLS isolation proven
- `expo export` (iOS bundle): succeeds (1285 modules; monorepo resolution works)
- TypeScript pinned to `~6.0.3` workspace-wide (pnpm override) — deterministic across clean reinstalls

## Critical review findings — FIXED

1. **TS version split** broke `pnpm -r typecheck` (TS5103) → pinned single TS version.
2. **Privilege escalation:** `profiles` UPDATE had no column guard (user could self-set `role='admin'`/`status`) → `BEFORE UPDATE` trigger (`guard_profile_privileged_columns`, SECURITY INVOKER) blocks non-`service_role` changes to `role`/`status`. Verified live.
3. **GDPR deletion** left storage objects orphaned → `delete_own_account` now deletes the user's `storage.objects` first. Verified live.

## Deferred follow-ups (agreed)

1. **Account-deletion UI** → build in the **Profiles sub-project** (the Profile tab that hosts it is built there). The `deleteAccount` RPC + provider method already exist.
2. **OAuth role propagation** → social signups currently default to `job_seeker` (chosen role doesn't survive the OAuth redirect via `queryParams`). Fix when wiring real Google/Apple keys: persist the selected role client-side before launching OAuth and set it on first session via a one-shot `set_initial_role` SECURITY DEFINER RPC (must coexist with the role-guard trigger from fix #2).
3. **Email-verify / reset deep-link token exchange** → the in-app flows + `recovering` state machine are complete; the on-device URL→session token exchange (open email link → `supabase.auth.setSession`) needs device verification (same bucket as live OAuth). `requestPasswordReset`/`signUp` redirects point at the `karehan://` scheme.

Also note for production: **Apple Sign-In** needs the native capability configured (Xcode/EAS); email confirmations are **off locally** (for tests) and must be **on** in the hosted project.

## Local dev setup

- Local Supabase via `pnpm dlx supabase start` (Docker). Mobile `.env` (gitignored) points at the local URL + publishable key.
- Hosted Supabase project exists for staging/prod (link later): dashboard project `mosozzwqubqrbarrpijn`.
- Run DB integration tests: export `SUPABASE_URL` + `SUPABASE_ANON_KEY` (publishable), then `pnpm --filter @karehan/db-tests test:integration`.
