# Launch readiness plan: end-to-end tests, safety switches, monitoring

Written 21 Dec 2026. Owner: Karam. Built by Claude.

## Goal

Every flow in TalentSouq is covered by an automated test that runs against a production-like copy of the system. If something breaks in production, Karam is told within minutes, by email and by push to his phone. We can pause the app, force an update and roll back an update without a new store build.

## Constraints (decided by Karam, 21 Dec)

- **No new costs.**
  - Local Supabase is the test environment. There's no hosted staging project.
  - Maestro runs on free local simulators and emulators, not Maestro Cloud and not EAS Workflows credits.
  - Monitoring uses free tools only.
- **Alerts go to email and to push on Karam's phone.**
- **One pull request per layer.** Each is reviewed, green and merged in order.

## Facts the plan is built on (checked 21 Dec)

| Fact | Consequence |
| --- | --- |
| CI has failed on every run since 8 Dec: a mobile typecheck error inside `phosphor-react-native`, and `seed_users` missing plus a Docker registry rate limit in the database job. | Nothing can be trusted until CI is green. PR 1 fixes this first. |
| `karamad10/karehan` is a **private** repo, with 2,000 free Actions minutes a month and macOS minutes counted 10×. | Heavy jobs (mobile E2E on an emulator) run weekly, on demand and before releases, never on every PR. iOS E2E runs on this Mac. |
| `karamad10/talentSouq` (the website) is **public**, so Actions minutes are free and unlimited. | Website tests run on every PR there. |
| The plan for GitHub's free tier doesn't allow required status checks on a private repo. | `scripts/deploy.sh` refuses to deploy a commit whose CI isn't green. That's our gate. |
| 87 app screens, 23 admin pages and routes, 23 edge functions, 131 migrations. | Flow inventory below. A coverage guard makes CI fail when a new screen, page, function or table has no test. |
| `is_test_data` and `is_demo` flags already exist. | Test and monitor accounts reuse them, so they never get emails, never show in stats and are never seen by real users. Tests prove this. |
| Sentry is in the mobile app, and `EXPO_PUBLIC_SENTRY_DSN` is set for production. The admin site has no error monitoring. | Add Sentry to admin (free tier). Karam sets up the Sentry alert rule, or gives Claude a token. |
| There's no maintenance mode and no minimum-version check. | PR 3. |
| The app is native-only (web disabled). | Playwright can't drive it. Maestro covers the app. |

## Test layers

1. **Database and security (Jest + local Supabase).**
   - Row-level security for every table, discovered automatically from the database, so a new table without a rule fails CI.
   - Storage bucket policies.
   - The test-data flag hides test accounts everywhere.
2. **Edge function contracts (Jest + `supabase functions serve` + mock providers).** Every function gets:
   - a check that it requires auth
   - a check that the wrong role is rejected
   - the happy path
   - bad input
   - signature checks (Stripe and Resend webhooks)
   - rate limits
3. **Admin site (Playwright).** Every admin page and employer console flow, against local Supabase, with data changes on.
4. **Website (Playwright, in the talentSouq repo).**
   - every page and link
   - English and Arabic
   - privacy and terms pages
   - deep-link files (`apple-app-site-association`, `assetlinks.json`)
   - security headers
5. **Mobile app (Maestro).**
   - every screen and flow, for seeker, employer, auth, email verification and suspended accounts
   - maintenance mode and forced update
   - Arabic (right-to-left)
   - runs on an iOS Simulator on this Mac and an Android emulator in CI (weekly, on demand)
6. **Production checks (every 10 minutes, free).** Read-only checks against the live system using a monitor secret and flagged monitor accounts. Alerts go out by email (Resend) and push (ntfy), and a daily "all green" email proves the monitor itself is alive.

### Outside services in tests (no cost, no real sends)

A local **mock provider server** (`tools/e2e-mocks`) stands in for:
- Anthropic, Voyage, Resend and Expo Push
- Stripe, using the official free `stripe/stripe-mock` image plus locally signed webhook events

Edge functions read an override base URL **only when they run against local Supabase**. The override is ignored if the Supabase URL isn't local, so production can never be pointed at a mock.

### What automation can't prove (manual release checklist instead)

- Google and Apple sign-in. Google blocks automated logins, so tests use password accounts; the OAuth code is unit-tested.
- A push notification actually appearing on a real phone. Tests prove the push is created and sent to Expo.
- A live Stripe payment. Tests use test mode and signed webhook events.
- How the app looks on a physical device.

These go into `docs/launch-readiness/RELEASE-CHECKLIST.md`. It takes about 10 minutes, before each store build.

## Pull requests, in order

Each PR: branch from latest main, all checks green locally and in CI, then merge and deploy (the deploy script runs migrations, then admin, then web). After each merge, update the Notion task.

### PR 1: CI green, deploy gate, plan and flow inventory
- Fix the `phosphor-react-native` typecheck error.
- Fix the database job:
  - pin the Supabase CLI to the version used locally
  - fix the `seed_users` seed error
  - make Docker pulls resilient (retry, skip services tests don't use)
- `scripts/deploy.sh` checks that CI passed on the commit being deployed.
- Add this plan and `FLOW-INVENTORY.md`.

### PR 2: test foundation
- `tools/e2e-mocks`: one small Node server that fakes Anthropic, Voyage, Resend and Expo Push. It records every request, so tests can assert on them. Plus `stripe-mock`.
- Edge function base-URL overrides, with the local-only guard.
- Deterministic E2E seed and factories: users, companies, jobs, applications and messages for each role, created through the real APIs.
- `pnpm e2e:up` / `pnpm e2e:down` start everything: Supabase, functions, mocks and admin.
- Mailpit helpers to read the verification and reset emails Supabase sends locally.

### PR 3: safety switches (maintenance mode, forced update)
- **Database:**
  - `app_settings` keys (as built): `maintenance` = `{enabled, message_en, message_ar}` and `app_versions` = `{min_ios, min_android, latest_ios, latest_android}`
  - `get_app_status()` readable by anyone; only admins can change it, and changes are audited
- **App:**
  - a status gate at the root, checked on launch and whenever the app comes back to the foreground
  - maintenance screen in English and Arabic; platform admins bypass it so we can check things during maintenance
  - "Update required" screen with a store link; a soft "Update available" prompt
  - fails open: if the status can't be loaded, it doesn't block, and existing error handling applies
  - it's JavaScript only, so it reaches build 46 users by OTA
- **Admin:** a switch on the Health page with a confirmation step, and a banner while maintenance is on.
- **Website:** a banner while maintenance is on. Moved to PR 6, because the website is a separate repo.
- **Tests:** database tests and Playwright now; Maestro in PR 7.
- **Version rule (needed from now on):** the app compares `Updates.runtimeVersion`, and `runtimeVersion` follows the app.json `version`. Every build so far is `1.0.0`. **Each new store build must bump app.json `version`.** Otherwise the minimum-version switch can't tell old builds from new ones, and OTAs can't target them separately.

### PR 4: database, security and edge function contract tests
- Auto-discovered row-level security matrix covering anon, seeker, another seeker, employer, another company's employer and admin, for select, insert, update and delete on every public table. A table missing from the matrix fails.
- Storage bucket tests: CVs private, logos public, and only the owner can write.
- A contract test file for each of the 23 edge functions.
- Run in CI with `supabase functions serve` and the mocks.

### PR 5: admin Playwright, full coverage
- Every page under `(dashboard)`, `(employer)` and the public routes:
  - careers, job pages
  - invite, reset and set password
  - billing return, privacy, terms
- Data changes on, against local Supabase in CI.
- Screenshots kept as CI artifacts on failure.

### PR 6: website Playwright (talentSouq repo)
- Every page returns 200 with no console errors, in English and Arabic.
- Internal and external links work.
- Store badge links are correct.
- Deep-link files are served with the right content and type.
- Security headers.
- 404 page.
- Runs on every PR there (free).

### PR 7: mobile app Maestro, full coverage
- **E2E build profile:**
  - Release configuration
  - **OTA updates turned off**, so a test build can never download a production update
  - pointed at local Supabase (`127.0.0.1` on iOS, `10.0.2.2` on Android)
- `testID`s added where text selectors would be fragile.
- **Flows, one or more per screen:**
  - **Auth:** sign up, log in, forgot and reset password, choose role, verify email (read from Mailpit), suspended account.
  - **Seeker:**
    - profile setup and every profile section
    - CV import, preview and match
    - search, filters, job detail, apply, applications
    - saved jobs, matches, companion setup, invites
    - feed and posts, follows, messages, notifications and their settings
    - blocked users, report, account deletion
  - **Employer:**
    - company setup and details, branding, members
    - post a job, jobs, applicants, applicant detail
    - ATS, folders, interviews, assessments
    - find candidates and filters, matches, quick hire, response manager
    - command center, credits and billing (checkout through stripe-mock plus a signed webhook)
    - feed, messages, notifications, blocked users
  - **App-wide:** maintenance screen, update required, Arabic and right-to-left on key screens, deep links.
- **How to run:**
  - `pnpm e2e:mobile:ios` on this Mac; required before each store build and OTA
  - Android emulator workflow in CI: weekly, on demand, and on release tags

### PR 8: coverage guard ("no exceptions", enforced)
- `docs/launch-readiness/flow-inventory.yml` maps every flow to the test or tests that cover it.
- A CI script fails if any of these lacks an entry and an existing test file:
  - an app screen file
  - an admin page
  - an edge function
  - a public table

### PR 9: production monitoring and alerts
- `ops_events` table, plus a shared wrapper so every edge function logs its failures.
- `ops-health` edge function, protected by a monitor secret, so no service key leaves Supabase. It reports:
  - database OK
  - edge function errors in the last 15 minutes
  - failed scheduled (pg_cron) jobs
  - email bounces and complaints
  - stuck queues
- **Monitor runner:** a small new **public** repo, `talentsouq-monitor` (public so Actions minutes are free). Every 10 minutes it checks:
  - website, admin, privacy and terms pages
  - `ops-health`
  - sign-in with flagged monitor accounts, then loading jobs and profile (read-only)
  - Stripe and Resend webhook endpoints are up
  - SSL certificates expiring within 14 days
- **On failure:**
  - email through Resend, from a send-only key
  - push through ntfy (free app, random private topic name)
  - a recovery message when the problem clears
- Daily 09:00 Dubai "all green" email. If it stops arriving, the monitor is down.
- Keep-alive step, so GitHub doesn't disable the schedule after 60 quiet days.
- Sentry added to the admin site (code ready; DSN from Karam).

### PR 10: hardening
- Supabase security and performance advisors: fix everything flagged.
- Rate limits and daily quotas checked on every AI, CV and email-sending function.
- Supabase Auth rate limits in production reviewed.
- Security headers on admin and website.
- CI checks:
  - secret scanning with gitleaks (free)
  - dependency audit
  - a check that no client bundle contains a service-role key
- Cost caps: Karam sets monthly limits in the Anthropic, Voyage and Resend dashboards. Notion task with exact steps.

### PR 11: backups and restore drill (free)
- Check the Supabase plan.
- If there are no included backups: an encrypted nightly `pg_dump` of production to this Mac (launchd), plus storage files weekly. Then an automatic restore into local Supabase with sanity checks, so we know the backup actually restores.
- Kept on Karam's Mac, so no new third party holds user data. That matches the privacy policy.

### PR 12: runbook, release checklist, staged OTA
- `docs/launch-readiness/RUNBOOK.md` covers each incident:
  - turn on maintenance
  - force an update
  - roll back an OTA
  - restore the database
  - rotate a leaked key
  - Stripe or email outage
- `RELEASE-CHECKLIST.md`. Step one: bump app.json `version` for every store build (see the PR 3 version rule). Only raise the admin "minimum version" once that build is live in the store.
- The deploy script publishes OTAs as a staged rollout (10% first, then 100%), with a one-command rollback.

## Things only Karam can do (Notion tasks)

1. Install the **ntfy** app on your phone and subscribe to the topic Claude gives you. Approve the email address for alerts.
2. Set monthly spend limits in Anthropic, Voyage and Resend.
3. In Sentry: create the admin project and an alert rule for new issues (email plus the Sentry app). Or give Claude a Sentry token and Claude does it.
4. Approve creating the public `talentsouq-monitor` repo. Done once.
5. For backups (PR 11): store the backup decryption key somewhere safe, offline.
6. Run the 10-minute manual release checklist before each store build.

## Done means

- CI green on main.
- Every inventory entry has a passing test, and the coverage guard is on.
- The safety switches are live in production.
- The production monitor runs every 10 minutes. A deliberately failed check has reached Karam by both email and push.
- One backup has been restored successfully.
- The runbook is written.
