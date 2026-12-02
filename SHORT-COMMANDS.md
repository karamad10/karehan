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

### Fixing production migration drift

This is the one that blocks `pnpm run deploy`:

```
Remote migration versions not found in local migrations directory.
✗ Local migrations and the remote database have drifted
```

It means production's migration history records a version that has **no file in
this repo**. The repo therefore no longer describes production, and a database
rebuilt from it would come out wrong — which is why the deploy stops rather than
shipping against a schema nobody can reproduce.

`pnpm run deploy` names the exact versions. To see them yourself:

```bash
pnpm run db:check    # rows with an empty "Local" column are the drift
```

**Step 1 — find out what the version actually did.** Supabase stores the SQL it
ran, so you never have to guess:

```bash
pnpm dlx supabase@2.116.0 db query --linked \
  "select array_to_string(statements, E';\n\n') from supabase_migrations.schema_migrations where version = '<version>';"
```

**Step 2 — read it, then pick one:**

- **It belongs in the repo** (the usual case). Save it as
  `supabase/migrations/<version>_<name>.sql` using the **same version number**.
  Production already records that version, so `db push` will never re-apply it;
  the file exists so a fresh rebuild lands in the same place. Verify the replay
  before committing:

  ```bash
  pnpm dlx supabase@2.116.0 db reset --local   # replays every migration in order
  ```

  Do not paste the recovered SQL in blind. A `db pull` diffs against whatever
  local database it found, so it can emit statements for objects that do not
  exist in a clean replay (dropping a constraint that was never created, say).
  Keep the intent, drop the noise, and make it idempotent.

- **It was a mistake and is not in production's schema.** Drop the stray row:

  ```bash
  pnpm dlx supabase@2.116.0 migration repair --status reverted <version>
  ```

  Only after confirming the objects it names really are absent from production.

Never fix drift by deleting migration files or by editing the remote history to
match a guess — both leave production undescribed.

### `db pull` is a loaded gun — read what it generates

`supabase db pull` writes the diff that turns **local into remote**. If your
local database is *behind*, that is what you want. If local is *ahead* — you
just wrote a migration and applied it locally — the generated
`*_remote_schema.sql` is a **rollback of your own work**.

That is exactly how `20260902132322_remote_schema.sql` got committed: it dropped
the `client_companies` table, dropped `jobs.client_company_id`, removed
`prefer_not_to_say` from the `gender` enum and dropped `posts_created_at_idx` —
undoing three shipped migrations in production. A second `db pull` put it all
back but was never committed, which is what produced the drift above.

So: **always open a generated `*_remote_schema.sql` before committing it.** If it
contains `drop table`, `drop column`, `drop index` or `drop policy` for anything
you just shipped, delete the file — you pulled in the wrong direction.

### Staying in sync (avoiding drift in the first place)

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
- `pnpm run deploy` checks the migration history *before* it touches any builds,
  and names the exact drifted versions with the commands to fix them.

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

---

## Cheat sheet — the easy version

Copy, paste, press Enter. Always start from the repository folder:
`cd ~/Desktop/karehan`

### Before any release

```bash
git checkout main && git pull           # get the latest merged code
```

### Release the app (the one you'll use most)

```bash
pnpm run deploy
```

Does everything in order: checks it's pointed at production, applies new
database changes, builds iOS + Android, and sends them to TestFlight and the
Play internal track. Takes ~1 minute here; the builds then run on Expo's
servers for ~20–40 minutes.

Want to see what it would do first, without changing anything?

```bash
DEPLOY_DRY_RUN=1 pnpm run deploy
```

### Give closed testers the new Android build

`pnpm run deploy` sends Android builds to **internal** testing only. Your closed
testers (Play's 12 testers × 14 days) stay on the old build until you run:

```bash
pnpm run promote                        # newest internal build → closed testing
pnpm run promote 45                     # or a specific build number
```

It prints what each track holds afterwards. Google may review it first
(minutes to hours); then testers pull to refresh in the Play Store.

### Server functions (AI features, emails, payments)

`pnpm run deploy` does **not** deploy these. Run this after merging a change
under `supabase/functions/`:

```bash
pnpm dlx supabase@2.116.0 functions deploy --project-ref mosozzwqubqrbarrpijn            # all of them
pnpm dlx supabase@2.116.0 functions deploy cv-match quick-hire --project-ref mosozzwqubqrbarrpijn   # just some
```

### Database only (no app build)

```bash
pnpm dlx supabase@2.116.0 db push --linked
```

### Admin dashboard + website

Nothing to run: Vercel deploys automatically when a pull request is merged
into `main`.

### Android APK for the website download

```bash
bash scripts/publish-apk.sh
```

### Check on builds and store submissions

```bash
cd apps/mobile && pnpm dlx eas-cli@23.1.0 build:list --limit 5 && cd ../..
```

Or open https://expo.dev/accounts/karehans-organization/projects/karehan/builds

### Turn features on or off (no release needed)

Admin dashboard → Overview → **Platform settings**: CV Match, Quick Hire,
Quick Hire "paid plans only", match-score weights, gender preference.

### Look something up in production

```bash
npx supabase@2 db query --linked "select count(*) from jobs where status = 'active';"
```

### Run the app locally

```bash
pnpm dev                                # local backend + app (Docker Desktop must be running)
pnpm stop                               # stop the local backend when done
```

### Never

- Never regenerate the Android keystore or change the Expo owner/slug (Play rejects the upload).
- Never run plain `pnpm deploy` (without `run`): that's an unrelated pnpm command.
