# Admin E2E

Playwright covers the browser-reachable admin flows and saves full-page screenshots for each major state.

## Run against the deployed dashboard

```bash
ADMIN_E2E_BASE_URL=https://karehan-admin.vercel.app \
ADMIN_E2E_EMAIL=<admin-email> \
ADMIN_E2E_PASSWORD=<admin-password> \
pnpm --filter @karehan/admin e2e
```

Screenshots are written to `apps/admin/e2e/screenshots/<project>/`.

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
pnpm --filter @karehan/admin e2e
```

If credentials are not provided, the unauthenticated/invalid-login checks still run and authenticated dashboard flows are skipped.

## Native mobile flows

The Karehan mobile app is iOS/Android native-only and cannot be fully driven by Playwright because web is intentionally disabled. Use EAS internal builds for real-device UAT, or add a native automation layer such as Maestro/Detox for app-store-grade mobile E2E.
