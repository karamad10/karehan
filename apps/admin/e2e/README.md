# Admin E2E

Playwright covers the browser-reachable admin flows and saves full-page screenshots for each major state.

By default the suite is safe for hosted smoke testing: it checks access control, login, navigation, filters, and sign-out. Tests that create or mutate data require explicit opt-in env vars.

## Run against the deployed dashboard

```bash
ADMIN_E2E_BASE_URL=https://talentsouq-admin.vercel.app \
ADMIN_E2E_EMAIL=<admin-email> \
ADMIN_E2E_PASSWORD=<admin-password> \
pnpm --filter @talentsouq/admin e2e
```

Screenshots are written to `apps/admin/e2e/screenshots/<project>/`.

Do not pass service-role credentials for the deployed dashboard unless it is a disposable staging project. The seeded action tests create users/jobs/categories/skills, and the broadcast test can notify every user in the selected segment.

## Run against local admin

In one terminal:

```bash
pnpm dev:admin
```

In another terminal:

```bash
ADMIN_E2E_BASE_URL=http://localhost:3000 \
ADMIN_E2E_EMAIL=<admin-email> \
ADMIN_E2E_PASSWORD=<admin-password> \
pnpm --filter @talentsouq/admin e2e
```

If credentials are not provided, the unauthenticated/invalid-login checks still run and authenticated dashboard flows are skipped.

## Run seeded mutation tests

Use this only against local Supabase or a disposable staging project:

```bash
ADMIN_E2E_BASE_URL=http://localhost:3000 \
ADMIN_E2E_EMAIL=<admin-email> \
ADMIN_E2E_PASSWORD=<admin-password> \
ADMIN_E2E_SUPABASE_URL=<test-supabase-url> \
ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY=<test-service-role-key> \
ADMIN_E2E_ALLOW_MUTATIONS=1 \
pnpm --filter @talentsouq/admin e2e
```

To also test the real broadcast send path, add `ADMIN_E2E_ALLOW_BROADCASTS=1`. That flow inserts notifications for every seeker in the target database, so keep it off for production/UAT accounts with real testers.

## Native mobile flows

The TalentSouq mobile app is iOS/Android native-only and cannot be fully driven by Playwright because web is intentionally disabled. Use EAS internal builds for real-device UAT, or add a native automation layer such as Maestro/Detox for app-store-grade mobile E2E.
