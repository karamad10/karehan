# Karehan

A dual-sided **recruitment marketplace** for the Gulf/GCC, built as native iOS & Android apps. Job seekers build a profile and apply to jobs; employers post listings and manage applicants; a super admin moderates the platform.

> **Status:** **V1 feature set complete** — all seven sub-projects (Foundation, Profiles, Jobs, Applications, Notifications, Payments, Admin) are built and tested. Remaining work is launch prep (live Stripe, hosted Supabase, store accounts/assets) — see [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md) and the [roadmap](#roadmap).

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Mobile apps (iOS + Android) | **Expo** / React Native (TypeScript), Expo Router |
| Backend | **Supabase** — Auth, Postgres + Row-Level Security, Storage, Realtime |
| Admin dashboard | **Next.js** (web) |
| Payments | **Stripe** (hosted web checkout; employer subscriptions) |
| Push | **Expo Push** |
| Tooling | pnpm workspaces, Jest + React Native Testing Library, GitHub Actions |

## Repository layout

```
karehan/
├─ apps/
│  ├─ mobile/        # Expo app — Job Seeker & Employer experiences
│  └─ admin/         # Next.js app — Super Admin dashboard
├─ packages/
│  └─ shared/        # Shared TS types, zod schemas, generated DB types, Supabase client
├─ supabase/         # Migrations, RLS policies, and DB integration tests
└─ docs/superpowers/ # Specs, implementation plans, and status notes
```

## Prerequisites

- **Node.js** 20+
- **pnpm** 9 (via Corepack — `corepack enable`)
- **Docker** (runs the local Supabase stack)
- **Supabase CLI** (no global install needed — invoked with `pnpm dlx supabase …`)
- For device builds: **Xcode** (iOS) / **Android Studio** (Android), or the **Expo Go** app for quick runs

## Getting started (quick — 1 command)

With **Docker running** and **pnpm** available (`corepack enable`):

```bash
pnpm dev
```

That's it. `pnpm dev` runs `scripts/dev-setup.sh` then launches the mobile app. The setup script is **idempotent** and:

1. installs dependencies (first run only),
2. starts the local Supabase stack (Docker),
3. applies all migrations,
4. writes `apps/mobile/.env` and `apps/admin/.env.local` from the running stack's keys,

then opens the Expo dev server — press **i** (iOS sim) / **a** (Android emulator), or scan the QR code with **Expo Go** on your phone.

```bash
pnpm dev:setup   # just the backend + env setup (no app launch)
pnpm dev         # setup + run the mobile app
pnpm dev:admin   # setup + run the admin dashboard at http://localhost:3000
pnpm stop        # stop the local Supabase stack
```

> Use `pnpm dev:setup` (not `pnpm setup`) — `setup` is a reserved pnpm built-in command.

> The **admin** dashboard needs an `admin`-role user. Sign up in the mobile app, then in Supabase Studio (http://127.0.0.1:54323) SQL editor run:
> `update public.profiles set role='admin' where email='you@example.com';`
>
> Push notifications and Stripe payments need extra config (an EAS `projectId` and live Stripe keys) — see [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md). The app runs fine without them; those features no-op locally.

<details>
<summary>Manual setup (what <code>pnpm setup</code> automates)</summary>

```bash
corepack enable && pnpm install
pnpm dlx supabase start                 # prints the local API URL + keys
pnpm dlx supabase migration up
cp apps/mobile/.env.example apps/mobile/.env
#   set EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY from `supabase status`
pnpm --filter @karehan/mobile start
```
</details>

## Scripts

Run across the whole workspace from the repo root:

```bash
pnpm -r typecheck     # TypeScript, every package
pnpm -r lint          # ESLint, every package
pnpm -r test          # unit tests (Jest)
```

Per package:

```bash
pnpm --filter @karehan/mobile start | ios | android | test | typecheck | lint
pnpm --filter @karehan/admin dev | build | typecheck
```

## Database & migrations

Migrations live in `supabase/migrations/` (timestamped). Common commands:

```bash
pnpm dlx supabase migration new <name>   # create a new migration
pnpm dlx supabase migration up           # apply pending migrations locally
pnpm dlx supabase gen types typescript --local > packages/shared/src/database.types.ts
```

After changing the schema, regenerate the shared DB types (the command above) so the apps stay type-safe.

## Testing

- **Unit tests** (`pnpm -r test`) — pure logic, validation schemas, and React Native components.
- **DB integration tests** — exercise the live local Supabase stack (signup trigger + Row-Level Security). Require the stack running:

  ```bash
  export SUPABASE_URL=http://127.0.0.1:54321
  export SUPABASE_ANON_KEY=<publishable key from `supabase status`>
  pnpm --filter @karehan/db-tests test:integration
  ```

## Roadmap

V1 was built sub-project by sub-project; each has its own spec and plan under `docs/superpowers/`. **All seven are complete.**

| # | Sub-project | Status |
|---|-------------|--------|
| 0–1 | Foundation & Auth — monorepo, auth, identity model, navigation | ✅ Done |
| 2 | Profiles — job-seeker profile + CV, employer company profile | ✅ Done |
| 3 | Jobs — posting, search, detail, bookmarks | ✅ Done |
| 4 | Applications — apply, status tracking, employer inbox | ✅ Done |
| 5 | Notifications — push, in-app centre, preferences | ✅ Done |
| 6 | Payments — employer subscriptions (Stripe, hosted checkout) | ✅ Done |
| 7 | Admin dashboard — moderation, users, analytics, broadcasts | ✅ Done |

**Next:** launch prep — see [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md).

## Conventions

- **TypeScript is pinned to a single version** workspace-wide (via a pnpm `overrides`) — keep it aligned or `pnpm -r typecheck` will break.
- **Local development uses a local Supabase stack**; email confirmations are disabled locally for tests and stay enabled in hosted environments.
- Secrets live in `.env` files (git-ignored); only `.env.example` is committed.

## Documentation

- Design specs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Current build status & follow-ups: `docs/superpowers/foundation-auth-status.md`
