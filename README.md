# Karehan

Karehan is a workspace for the recruitment app: an Expo mobile app, a Next.js admin app, shared TypeScript utilities, and Supabase database assets.

## Workspace

- `apps/mobile` — Expo Router mobile app for job seekers and employers.
- `apps/admin` — Next.js admin dashboard shell.
- `packages/shared` — shared roles, validation schemas, Supabase client helpers, and database types.
- `supabase` — local Supabase configuration, migrations, and database integration tests.
- `docs` — implementation plans, specs, and status notes.

## Local Testing

Use Node 22+ for Expo SDK 56, then install dependencies with `pnpm install`.

```bash
pnpm test
pnpm test:mobile
pnpm test:shared
pnpm test:coverage
pnpm test:db
```

Mobile test helpers live in `apps/mobile/test`. Shared package test helpers live in `packages/shared/src/test`.
