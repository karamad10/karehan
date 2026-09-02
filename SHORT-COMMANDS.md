# TalentSouq Short Commands

Run these commands from the repository root unless a section says otherwise.

## Production release

```bash
# Verify production targets and preview pending SQL; changes nothing
DEPLOY_DRY_RUN=1 pnpm run deploy

# Apply pending production migrations, then queue iOS and Android store builds
# with automatic submission (iOS → TestFlight, Android → Play internal track)
pnpm run deploy
```

Always include `run`: pnpm has its own unrelated built-in command named
`deploy`, so `pnpm run deploy` is the unambiguous TalentSouq release command.

## Install and initial setup

```bash
corepack enable                         # Enable the package manager shim
pnpm install                            # Install/update workspace dependencies
pnpm install --frozen-lockfile          # Reproduce the lockfile exactly (CI)
pnpm dev:setup                          # Start local Supabase and write local env files
```

Docker Desktop must be running before `pnpm dev:setup` or `pnpm dev`.

## Daily development

```bash
pnpm dev                                # Setup backend and start mobile Metro
pnpm dev:mobile                         # Start Metro without backend setup
pnpm dev:clean                          # Setup and start Metro with a cleared cache
pnpm dev:admin                          # Setup and start admin at localhost:3000
pnpm stop                               # Stop the local Supabase stack
```

## Mobile app

```bash
pnpm --filter @talentsouq/mobile start           # Start the Expo dev client
pnpm --filter @talentsouq/mobile run:ios         # Build/run iOS Simulator
pnpm --filter @talentsouq/mobile run:ios:device  # Build/run a connected iOS device
pnpm --filter @talentsouq/mobile run:android     # Build/run Android
pnpm --filter @talentsouq/mobile start:clean     # Clear Metro cache and start
```

Expo Go is not supported; use the project development build.

## Code quality and tests

```bash
pnpm typecheck                           # Type-check every workspace package
pnpm lint                                # Lint every workspace package
pnpm test                                # Run unit tests across the workspace
pnpm e2e:admin                           # Run admin Playwright tests

pnpm --filter @talentsouq/mobile typecheck
pnpm --filter @talentsouq/mobile lint
pnpm --filter @talentsouq/mobile test
pnpm --filter @talentsouq/mobile test -- AiAssistCard

pnpm --filter @talentsouq/admin typecheck
pnpm --filter @talentsouq/admin lint
pnpm --filter @talentsouq/admin build
pnpm --filter @talentsouq/admin e2e:headed
pnpm --filter @talentsouq/admin e2e:ui

pnpm --filter @talentsouq/db-tests test:integration
```

The database integration tests require the local Supabase stack to be running.

## Expo health checks

```bash
pnpm --filter @talentsouq/mobile exec expo install --check
pnpm --filter @talentsouq/mobile exec expo-doctor
```

## Local Supabase

```bash
pnpm dlx supabase@2.116.0 start
pnpm dlx supabase@2.116.0 status
pnpm dlx supabase@2.116.0 stop
pnpm dlx supabase@2.116.0 migration new <migration_name>
pnpm dlx supabase@2.116.0 migration up
pnpm dlx supabase@2.116.0 migration list --local
pnpm dlx supabase@2.116.0 db advisors --local
pnpm dlx supabase@2.116.0 db reset --local
pnpm dlx supabase@2.116.0 gen types typescript --local > packages/shared/src/database.types.ts
```

`db reset` destroys and recreates only the local database, then runs migrations
and seed data. Never point it at a hosted database.

### Fixing a local migration history mismatch

If `pnpm dev:setup` / `pnpm dev:admin` fails on `migration up` with a mismatched
history error:

```bash
# 1. Make sure your local git repo is up-to-date (pull latest migrations first)
git pull

# 2. If the error persists, repair the migration history table
#    (replace the version numbers with the ones named in the error output)
pnpm dlx supabase@2.116.0 migration repair --local --status reverted 20260829140000 20260829150000 20260829170000

# 3. Then pull remote migration state to resync local
pnpm dlx supabase@2.116.0 db pull --local
```

There is no global `supabase` binary in this repo — always run it via
`pnpm dlx supabase@2.116.0 ...`, not bare `supabase ...`.

### Staying in sync (avoiding drift in the first place)

Migration history drift happens when the database schema changes without a
matching committed migration file — almost always from editing tables/policies
directly in Supabase Studio's Table/SQL editor, or running `db push` from an
uncommitted local migration on someone else's machine. Rules to avoid it:

- **Never** make schema changes in Supabase Studio directly. Always run
  `pnpm dlx supabase@2.116.0 migration new <name>`, write the SQL, apply it
  locally with `migration up`, commit the file, then deploy via `pnpm run deploy`
  (which pushes migrations before touching builds).
- Before starting work each day (or before `pnpm run deploy`), run:
  ```bash
  pnpm run db:check    # supabase migration list --linked
  ```
  and confirm the "Local" and "Remote" columns match. Catching drift here is
  much cheaper than debugging it mid-deploy.
- `pull` before you `push`: after `git pull`, re-run `pnpm dev:setup` so your
  local stack picks up any new migration files teammates added.
- `pnpm run deploy` now fails fast with a clear message (instead of a raw CLI
  error) if it detects migration drift before it touches any builds.

## Hosted Supabase checks

```bash
pnpm dlx supabase@2.116.0 login
pnpm dlx supabase@2.116.0 projects list
pnpm dlx supabase@2.116.0 migration list --linked
pnpm dlx supabase@2.116.0 db advisors --linked --type all
pnpm dlx supabase@2.116.0 db push --linked --dry-run --include-all --skip-vault
pnpm dlx supabase@2.116.0 functions list --project-ref mosozzwqubqrbarrpijn
pnpm dlx supabase@2.116.0 secrets list --project-ref mosozzwqubqrbarrpijn
```

Use `pnpm run deploy` for production migration changes. It verifies the exact
project, disables seed loading, validates the database, and starts store builds.

## Edge Functions

```bash
pnpm dlx supabase@2.116.0 functions serve <function_name>
pnpm dlx supabase@2.116.0 functions deploy <function_name> --project-ref mosozzwqubqrbarrpijn
```

## EAS account and configuration

Run these from `apps/mobile`:

```bash
cd apps/mobile
pnpm dlx eas-cli@23.1.0 login
pnpm dlx eas-cli@23.1.0 whoami
pnpm dlx eas-cli@23.1.0 project:info
pnpm dlx eas-cli@23.1.0 config --platform ios --profile production
pnpm dlx eas-cli@23.1.0 config --platform android --profile production
pnpm dlx eas-cli@23.1.0 env:list --environment production
```

## EAS builds and submissions

Prefer `pnpm run deploy` for a normal release. These commands are useful for
inspection or one-platform recovery:

```bash
cd apps/mobile
pnpm dlx eas-cli@23.1.0 build:list --limit 5 --non-interactive
pnpm dlx eas-cli@23.1.0 build:view <build_id>

pnpm dlx eas-cli@23.1.0 build --platform ios --profile production --auto-submit
pnpm dlx eas-cli@23.1.0 build --platform android --profile production --auto-submit

pnpm dlx eas-cli@23.1.0 submit --platform ios --profile production --latest --wait
pnpm dlx eas-cli@23.1.0 submit --platform android --profile production --latest --wait
```

## Admin production preview

```bash
pnpm --filter @talentsouq/admin build
pnpm --filter @talentsouq/admin start
```

## Useful Git checks

```bash
git status --short
git diff --check
git diff --stat
git log --oneline --decorate -10
```
