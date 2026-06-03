# Karehan

A dual-sided **recruitment marketplace** for the Gulf/GCC, built as native iOS & Android apps. Job seekers build a profile and apply to jobs; employers post listings and manage applicants; a super admin moderates the platform.

> **Status:** V1 in progress. The **Foundation & Auth** layer is complete (auth, identity model, navigation shells). See the [roadmap](#roadmap) and [`docs/superpowers/foundation-auth-status.md`](docs/superpowers/foundation-auth-status.md).

---

## Tech stack

| Layer                       | Technology                                                            |
| --------------------------- | --------------------------------------------------------------------- |
| Mobile apps (iOS + Android) | **Expo** / React Native (TypeScript), Expo Router                     |
| Backend                     | **Supabase** — Auth, Postgres + Row-Level Security, Storage, Realtime |
| Admin dashboard             | **Next.js** (web)                                                     |
| Payments                    | **Stripe + PayPal** (web checkout; employers only)                    |
| Push                        | **Expo Push**                                                         |
| Tooling                     | pnpm workspaces, Jest + React Native Testing Library, GitHub Actions  |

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

- **Node.js** 22+
- **pnpm** 9 (via Corepack — `corepack enable`)
- **Docker** (runs the local Supabase stack)
- **Supabase CLI** (no global install needed — invoked with `pnpm dlx supabase …`)
- For device builds: **Xcode** (iOS) / **Android Studio** (Android), or the **Expo Go** app for quick runs

## Getting started

```bash
# 1. Install dependencies
corepack enable
pnpm install

# 2. Start the local Supabase stack (Docker must be running)
pnpm dlx supabase start        # prints the local API URL + keys

# 3. Configure the mobile app's environment
cp apps/mobile/.env.example apps/mobile/.env
#   then set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
#   to the values printed by `supabase start` (or `pnpm dlx supabase status`)

# 4. Run the mobile app
pnpm --filter @karehan/mobile start   # then press i (iOS) / a (Android)
```

To run the admin dashboard: `pnpm --filter @karehan/admin dev`.

## Scripts

Run across the whole workspace from the repo root:

```bash
pnpm -r typecheck     # TypeScript, every package
pnpm -r lint          # ESLint, every package
pnpm -r test          # unit tests (Jest)
pnpm check:readmes    # verify every repo folder has a README
pnpm check:env        # verify committed env examples include required keys
pnpm workspace:summary # print workspace scripts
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
- **Testing strategy** — see `docs/testing-strategy.md` for layers, mocks, fixtures, and coverage priorities.
- **Local testing runbook** — see `docs/runbooks/local-testing.md`.
- **DB integration tests** — exercise the live local Supabase stack (signup trigger + Row-Level Security). Require the stack running:

  ```bash
  export SUPABASE_URL=http://127.0.0.1:54321
  export SUPABASE_ANON_KEY=<publishable key from `supabase status`>
  pnpm --filter @karehan/db-tests test:integration
  ```

## Roadmap

V1 is built sub-project by sub-project; each has its own spec and plan under `docs/superpowers/`.

| #   | Sub-project                                                    | Status  |
| --- | -------------------------------------------------------------- | ------- |
| 0–1 | Foundation & Auth — monorepo, auth, identity model, navigation | ✅ Done |
| 2   | Profiles — job-seeker profile + CV, employer company profile   | ⏳ Next |
| 3   | Jobs — posting, search, detail, bookmarks                      | Planned |
| 4   | Applications — apply, status tracking, employer inbox          | Planned |
| 5   | Notifications — push, in-app centre, preferences               | Planned |
| 6   | Payments — employer subscriptions (Stripe/PayPal)              | Planned |
| 7   | Admin dashboard — moderation, users, revenue, analytics        | Planned |

## Conventions

- **TypeScript is pinned to a single version** workspace-wide (via a pnpm `overrides`) — keep it aligned or `pnpm -r typecheck` will break.
- **Local development uses a local Supabase stack**; email confirmations are disabled locally for tests and stay enabled in hosted environments.
- Secrets live in `.env` files (git-ignored); only `.env.example` is committed.

## Documentation

- Design specs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Current build status & follow-ups: `docs/superpowers/foundation-auth-status.md`
