# Karehan

A dual-sided **recruitment marketplace** for the Gulf/GCC, built as native iOS & Android apps. Job seekers build a profile and apply to jobs; employers post listings and manage applicants; a super admin moderates the platform.

> **Status:** **V1 feature set complete and UAT wiring in progress** — all seven sub-projects (Foundation, Profiles, Jobs, Applications, Notifications, Payments, Admin) are built. Hosted Supabase, Expo/EAS, and Stripe test-mode billing are now connected; remaining work is end-to-end UAT, push verification, legal/store assets, Apple/Google account setup, and live-mode credentials. See [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md).

---

## Tech stack

| Layer                       | Technology                                                            |
| --------------------------- | --------------------------------------------------------------------- |
| Mobile apps (iOS + Android) | **Expo** / React Native (TypeScript), Expo Router                     |
| Backend                     | **Supabase** — Auth, Postgres + Row-Level Security, Storage, Realtime |
| Admin dashboard             | **Next.js** (web)                                                     |
| Payments                    | **Stripe** (hosted web checkout; employer subscriptions)              |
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

- **Node.js** 20+
- **pnpm** 9 (via Corepack — `corepack enable`)
- **Docker** (runs the local Supabase stack)
- **Supabase CLI** (no global install needed — invoked with `pnpm dlx supabase …`)
- For device builds: **Xcode** (iOS) / **Android Studio** (Android), or an **EAS development build** on a physical device

## Getting started (quick — 1 command)

With **Docker running** and **pnpm** available (`corepack enable`):

```bash
pnpm dev
```

`pnpm dev` runs `scripts/dev-setup.sh` (idempotent) then starts Metro. The setup script:

1. installs dependencies (first run only),
2. starts the local Supabase stack (Docker),
3. applies all migrations,
4. writes `apps/mobile/.env` and `apps/admin/.env.local` from the running stack's keys.

### ⚠️ Expo Go does NOT work — this app needs a development build

The mobile app uses **custom native modules** (`react-native-pdf` for CV viewing, `react-native-blob-util`, push) that aren't bundled in **Expo Go** — so Expo Go shows "Incompatible SDK / needs a newer version" and can't run the app. You need a **development build** (a custom dev client compiled with these modules). Build it **once**, then `pnpm dev` connects to it.

**Option A — iOS Simulator (needs Xcode):**

```bash
# one-time: install Xcode from the Mac App Store (also installs the iOS Simulator)
pnpm --filter @karehan/mobile run:ios   # unsigned simulator build; no Apple signing required
# thereafter just:  pnpm dev            # Metro; the dev build reloads from it
```

**Option B — Android (needs Android Studio + an emulator/device):**

```bash
pnpm --filter @karehan/mobile run:android
```

**Option C — no local toolchain (cloud build via EAS):** the Expo project is linked as `@karehans-organization/karehan`. Log in with the project account, then run `cd apps/mobile && npx eas build --profile development --platform android` → install the resulting APK on an Android phone → `pnpm dev` and open it from the dev client. (iOS device dev builds also need an Apple Developer account.)

```bash
pnpm dev:setup   # just the backend + env setup (no app launch)
pnpm dev         # setup + start Metro for the dev build
pnpm dev:admin   # setup + run the admin dashboard at http://localhost:3000
pnpm stop        # stop the local Supabase stack
```

> Use `pnpm dev:setup` (not `pnpm setup`) — `setup` is a reserved pnpm built-in command.

The mobile app targets **iOS & Android only** (`platforms` in `app.json`); web is intentionally disabled (the native deps and push don't run on web — the **admin** is the web surface).

**Troubleshooting:** if the bundler throws `Unable to resolve module …` (common after `pnpm install` relinks `node_modules`), run **`pnpm dev:clean`** — it restarts the app with a cleared Metro cache (`expo start -c`).

> The **admin** dashboard needs an `admin`-role user. Sign up in the mobile app, then in Supabase Studio (http://127.0.0.1:54323) SQL editor run:
> `update public.profiles set role='admin' where email='you@example.com';`
>
> Push notifications and Stripe payments need hosted-service config for full end-to-end testing. Expo/EAS, hosted Supabase, and Stripe test mode are already wired for UAT; live store release still needs production credentials and account verification. See [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md).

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

## Hosted UAT Services

Current hosted test/UAT wiring:

- Expo/EAS project: `@karehans-organization/karehan`, project ID `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`.
- Supabase project: `Karehan`, ref `mosozzwqubqrbarrpijn`, URL `https://mosozzwqubqrbarrpijn.supabase.co`.
- Deployed Edge Functions: `send-push`, `create-checkout-session`, `create-portal-session`, `stripe-webhook`.
- Stripe test mode: `Karehan Pro` product, monthly/yearly prices, hosted checkout, customer portal, and webhook secrets configured in Supabase.
- Admin dashboard: deployed on Vercel at `https://karehan-admin.vercel.app`.

Secrets are intentionally not committed. Local env files and `supabase/.temp/` are git-ignored. See [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md) for the remaining launch checklist.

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

| #   | Sub-project                                                    | Status  |
| --- | -------------------------------------------------------------- | ------- |
| 0–1 | Foundation & Auth — monorepo, auth, identity model, navigation | ✅ Done |
| 2   | Profiles — job-seeker profile + CV, employer company profile   | ✅ Done |
| 3   | Jobs — posting, search, detail, bookmarks, seeker recommendations | ✅ Done |
| 4   | Applications — apply, status tracking, employer inbox          | ✅ Done |
| 5   | Notifications — push, in-app centre, preferences               | ✅ Done |
| 6   | Payments — employer subscriptions (Stripe, hosted checkout)    | ✅ Done |
| 7   | Admin dashboard — moderation, users, analytics, broadcasts     | ✅ Done |

**Next:** launch prep — see [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md).

## Conventions

- **TypeScript is pinned to a single version** workspace-wide (via a pnpm `overrides`) — keep it aligned or `pnpm -r typecheck` will break.
- **Local development uses a local Supabase stack**; email confirmations are disabled locally for tests and stay enabled in hosted environments.
- Secrets live in `.env` files (git-ignored); only `.env.example` is committed.

## Documentation

- Design specs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Current build status & follow-ups: `docs/superpowers/foundation-auth-status.md`
