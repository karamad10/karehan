# TalentSouq

A dual-sided **recruitment marketplace** for the Gulf/GCC, built as native iOS & Android apps. Job seekers build a profile and apply to jobs; employers post listings and manage applicants; a super admin moderates the platform.

> **Status (2026-08-30): in store review pipelines.** The V1 feature set, the
> employer spec, and the TalentSouq rebrand are built. Production builds shipped
> on 2026-08-30 — Android `versionCode 27` to the Play **internal** track, iOS
> `buildNumber 19` to **TestFlight**.
>
> What is left is mostly external: `talentsouq.it.com` does not yet serve HTTPS
> (which blocks the privacy-policy URL both stores require, the in-app legal
> links, and job deep links), the legal text still needs replacing with our own,
> and store assets plus real-device UAT are outstanding.
>
> **Start here:** [`NEXT_STEPS.md`](NEXT_STEPS.md) — ordered, with what blocks what.
> Reference detail lives in [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md)
> and [`PUBLISHING_TODO.md`](PUBLISHING_TODO.md).

---

# 🚨🚨 ANDROID SIGNING — DO NOT BREAK THIS 🚨🚨

## ⛔️ NEVER regenerate the Android keystore. NEVER.

> ## Google Play permanently expects the **upload key** with fingerprint:
>
> ## `SHA1: 5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6`
>
> ## If a build is signed with any other key, Play rejects it: _"signed with the wrong key."_

**What went wrong before (June 2026):** the EAS keystore was regenerated **multiple times**, producing 4 different signing keys (`5D:2E`, `EF:C2`, `CB:09`, `AA:EB`). Google had locked onto `CB:09` (the first accepted upload). Every later build used a different key → rejected for ~6 builds over 2 days. **Fix applied:** Google upload-key reset to the current `5D:2E` key.

### Rules to keep this working forever:

1. **DO NOT** run `eas credentials` and choose to create/replace/regenerate the Android keystore.
2. **DO NOT** change `owner` or `slug` in `apps/mobile/app.json` (currently `karehans-organization` / `karehan`). Changing them splits EAS credentials and pulls a _different_ keystore.
3. EAS reuses `5D:2E` automatically as long as credentials are left alone. Leave them alone.
4. If Play ever rejects an upload again: check the build's signing fingerprint with
   `keytool -printcert -jarfile <file>.aab | grep SHA1` — it **must** be `5D:2E…`.
5. The recovery file (current upload cert as PEM) lives at `~/Desktop/upload_certificate.pem`. To reset the upload key in Play Console: **App integrity → App signing → Request upload key reset** (one free reset; ≤48h to apply).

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
talentsouq/
├─ apps/
│  ├─ mobile/        # Expo app — Job Seeker & Employer experiences
│  └─ admin/         # Next.js app — Super Admin dashboard
├─ packages/
│  └─ shared/        # Shared TS types, zod schemas, generated DB types, Supabase client
├─ supabase/
│  ├─ functions/     # Edge Functions (Deno); `_shared/` holds cross-function helpers
│  └─ migrations/    # SQL migrations, RLS policies, DB integration tests
└─ docs/             # ai-matching.md (AI feature runbook), superpowers/ (specs & plans)
```

## TalentAi — AI companion & profile helpers

A Claude + Voyage powered layer surfaced in the **TalentAi** tab: seekers/employers
describe what they want in free text, Claude parses it into structured intent,
Voyage embeds it, and a weekly job ranks matches by semantic similarity (pgvector)
and delivers a digest through the existing push pipeline. The tab also hosts
profile-building helpers (AI CV draft, bio rewrite) and a completeness nudge.

Architecture, secrets, and the deploy runbook: [`docs/ai-matching.md`](docs/ai-matching.md).

## Prerequisites

- **Node.js** 22+ (current Supabase client libraries no longer support Node.js 20)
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
pnpm --filter @talentsouq/mobile run:ios   # unsigned simulator build; no Apple signing required
# thereafter just:  pnpm dev            # Metro; the dev build reloads from it
```

**Option B — Android (needs Android Studio + an emulator/device):**

```bash
pnpm --filter @talentsouq/mobile run:android
```

**Option C — no local toolchain (cloud build via EAS):** the Expo project is linked as `@talentsouqs-organization/talentsouq`. Log in with the project account, then run `cd apps/mobile && npx eas build --profile development --platform android` → install the resulting APK on an Android phone → `pnpm dev` and open it from the dev client. (iOS device dev builds also need an Apple Developer account.)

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
pnpm --filter @talentsouq/mobile start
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
pnpm --filter @talentsouq/mobile start | ios | android | test | typecheck | lint
pnpm --filter @talentsouq/admin dev | build | typecheck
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

- Expo/EAS project: `@talentsouqs-organization/talentsouq`, project ID `ba84af4d-35a9-4804-b698-1b7c4d4dee7a`.
- Supabase project: `TalentSouq`, ref `mosozzwqubqrbarrpijn`, URL `https://mosozzwqubqrbarrpijn.supabase.co`.
- Deployed Edge Functions: `send-push`, `create-checkout-session`, `create-portal-session`, `stripe-webhook`.
- Stripe test mode: `TalentSouq Pro` product, monthly/yearly prices, hosted checkout, customer portal, and webhook secrets configured in Supabase.
- Admin dashboard: deployed on Vercel at `https://talentsouq-admin.vercel.app`.

### Production release

From the repository root, deploy pending production migrations and queue both
mobile store builds with automatic submission:

```bash
pnpm run deploy
```

To validate the production targets and preview pending SQL without changing
the database or starting builds:

```bash
DEPLOY_DRY_RUN=1 pnpm run deploy
```

Secrets are intentionally not committed. Local env files and `supabase/.temp/` are git-ignored. See [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md) for the remaining launch checklist.

## Testing

- **Unit tests** (`pnpm -r test`) — pure logic, validation schemas, and React Native components.
- **DB integration tests** — exercise the live local Supabase stack (signup trigger + Row-Level Security). Require the stack running:

  ```bash
  export SUPABASE_URL=http://127.0.0.1:54321
  export SUPABASE_ANON_KEY=<publishable key from `supabase status`>
  pnpm --filter @talentsouq/db-tests test:integration
  ```

## Roadmap

V1 was built sub-project by sub-project; each has its own spec and plan under `docs/superpowers/`. **All seven are complete.**

| #   | Sub-project                                                       | Status  |
| --- | ----------------------------------------------------------------- | ------- |
| 0–1 | Foundation & Auth — monorepo, auth, identity model, navigation    | ✅ Done |
| 2   | Profiles — job-seeker profile + CV, employer company profile      | ✅ Done |
| 3   | Jobs — posting, search, detail, bookmarks, seeker recommendations | ✅ Done |
| 4   | Applications — apply, status tracking, employer inbox             | ✅ Done |
| 5   | Notifications — push, in-app centre, preferences                  | ✅ Done |
| 6   | Payments — employer subscriptions (Stripe, hosted checkout)       | ✅ Done |
| 7   | Admin dashboard — moderation, users, analytics, broadcasts        | ✅ Done |

**Next:** launch prep — see [`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md).

## Conventions

- **TypeScript is pinned to a single version** workspace-wide (via a pnpm `overrides`) — keep it aligned or `pnpm -r typecheck` will break.
- **Local development uses a local Supabase stack**; email confirmations are disabled locally for tests and stay enabled in hosted environments.
- Secrets live in `.env` files (git-ignored); only `.env.example` is committed.

## Documentation

**Start here:**

- **What's left before launch, ordered: [`NEXT_STEPS.md`](NEXT_STEPS.md)**
- Reference detail behind it: `docs/launch/launch-readiness.md`
- Store submission walkthrough: `PUBLISHING_TODO.md`

Everything else:

- Project command reference: [`SHORT-COMMANDS.md`](SHORT-COMMANDS.md)
- Mobile app run/build/release guide: `apps/mobile/README.md`
- Employer spec vs. what's actually built: `docs/specs/implementation-status.md`
- **Subscription bundles (free / Basic / Premium), quotas and Stripe setup:
  `docs/specs/subscription-bundles.md`** — read this before touching billing,
  allowances, or anything that spends a credit. It also lists the four Stripe
  prices that must exist before the app can charge anyone.
- AI companion / matching runbook: `docs/ai-matching.md`
- UX audit reconnaissance: `AUDIT_MAP.md`
- Play Data safety answers: `docs/launch/play-data-safety.md`
- Apple privacy nutrition label answers: `docs/launch/apple-app-privacy.md`
- Store listing copy and asset checklist: `docs/launch/store-listing.md`
- Employer app functional spec: `docs/specs/employer-mobile-app.md`
- Customer web replica architecture: `docs/web/README.md`
- Customer web replica implementation plan: `docs/web/implementation-plan.md`
- Legal text: the **published** pages at `/privacy` and `/terms` are hardcoded in
  `apps/admin/app/privacy/page.tsx` and `apps/admin/app/terms/page.tsx` (UAE governing
  law; entity is Triovate Management Consultancies L.L.C, Dubai, trade licence
  1547905). `docs/legal/privacy-policy.md` and `docs/legal/terms-of-service.md` are a
  superseded generic template — see the flag header in either file — kept for
  reference only, not published.
- Design specs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Historical foundation/auth status: `docs/superpowers/foundation-auth-status.md`

## Release builds

Run all release commands from the mobile app directory unless noted:

```bash
cd <repo-root>
pnpm install
pnpm --filter @talentsouq/mobile typecheck
pnpm --filter @talentsouq/mobile lint
pnpm --filter @talentsouq/mobile test -- --runInBand

cd apps/mobile
pnpm dlx eas-cli login
pnpm dlx eas-cli whoami
pnpm dlx eas-cli env:push production --path .env
```

Android production build for Google Play:

```bash
pnpm dlx eas-cli build --platform android --profile production --wait
```

This produces an Android App Bundle (`.aab`). Download it from the EAS build page, or list/download it with:

```bash
pnpm dlx eas-cli build:list --platform android --status finished --limit 5
pnpm dlx eas-cli build:download --build-id YOUR_BUILD_ID
```

Automated Google Play upload requires `apps/mobile/google-play-service-account.json`, which is intentionally not committed:

```bash
pnpm dlx eas-cli submit --platform android --profile production --latest --wait
```

Current release notes are tracked in `apps/mobile/README.md` and `docs/launch/launch-readiness.md`.

📋 Exact list to make login/register fully production-ready
Code — done ✅ (above): deep-link confirmation, friendly errors, already-registered, normalization, resend.

Supabase dashboard config (you must do — hosted project):

Auth → URL Configuration → Redirect URLs: add talentsouq://, talentsouq://verify-email, talentsouq://set-new-password (and talentsouq://billing). Without these, confirmation/reset/OAuth links are rejected.
Email confirmations: ON in hosted (keep OFF locally for tests — already the case).
Customize email templates (Auth → Email Templates): branded confirmation + reset emails. Default Supabase sender is fine for testing but set up a custom SMTP (e.g. Resend/SES) before launch — the default has very low rate limits and "supabase.io" sender hurts deliverability/trust.
Leaked-password protection: ON (Auth → Policies) — rejects pwned passwords (the weak password mapping is already handled).
Rate limits: confirm the email/OTP send limits are sane for your volume.
OAuth providers (Google + Apple) — required since both buttons exist: 6. Google: create OAuth client (iOS + Android + Web), add client IDs/secret in Supabase → Auth → Providers → Google. 7. Apple: Apple is mandatory for App Store approval because you offer Google sign-in. expo-apple-authentication is already a dependency but you're using the web OAuth flow. Recommended: switch Apple to native Sign in with Apple for a compliant, smooth UX; configure the Apple provider (Services ID, key) in Supabase either way. 8. Verify the OAuth redirect (talentsouq://) round-trips on a real device build (not Expo Go).

Store / platform: 9. Deep-link verification: iOS associated domains / Android intent filters are handled by the scheme, but test the full email-link → app-open flow on physical iOS and Android. 10. Android and iOS both use the permanent store identifier `com.karehan.app`. 11. Account deletion is implemented (delete_own_account RPC) — good, Apple requires it.

Nice-to-have (not blockers): 12. Show a password-strength hint on sign-up; optionally raise the 8-char minimum. 13. "Forgot password?" is wired; confirm the reset email deep-link round-trips on device.

Want me to (a) switch Apple to native expo-apple-authentication, or (b) add the talentsouq:// redirect URLs and email templates via the Supabase config files in the repo?
