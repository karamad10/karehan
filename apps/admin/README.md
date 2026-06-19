# TalentSouq Admin

Super-admin dashboard for TalentSouq (Next.js App Router). Moderation (users/jobs), analytics overview, content management, and push broadcasts. Auth is Supabase email/password gated to the `admin` role; all privileged reads/writes run server-side with the service-role key.

## Run locally
From the repo root: `pnpm dev:admin` (boots local Supabase + writes env + runs the app at http://localhost:3000). Needs an `admin`-role user — see the root README / `docs/launch/launch-readiness.md`.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`.

For local development, `pnpm dev:admin` writes `apps/admin/.env.local` from the local Supabase stack. For hosted UAT, point these values at the hosted TalentSouq Supabase project (`mosozzwqubqrbarrpijn`) and keep `SUPABASE_SERVICE_ROLE_KEY` server-only.

The admin dashboard has no Stripe secret key. It only reads subscription rows and uses `ADMIN_PRO_MONTHLY_PRICE` / `ADMIN_PRO_YEARLY_PRICE` for dashboard MRR estimates.

## Deploy to Vercel

The dashboard deploys as its own Vercel project from the monorepo root. `vercel.json` points Vercel at `apps/admin/package.json`, and `.vercelignore` keeps local caches/tooling out of upload archives.

```bash
pnpm dlx vercel login
pnpm dlx vercel link --project talentsouq-admin
pnpm dlx vercel env add NEXT_PUBLIC_SUPABASE_URL production
pnpm dlx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
pnpm dlx vercel env add SUPABASE_SERVICE_ROLE_KEY production
pnpm dlx vercel env add ADMIN_PRO_MONTHLY_PRICE production
pnpm dlx vercel env add ADMIN_PRO_YEARLY_PRICE production
pnpm dlx vercel --prod --archive=tgz
```

Production is deployed at `https://talentsouq-admin.vercel.app`. Use the same env values for `preview` when testing pull requests or preview deployments.

## E2E smoke tests

Playwright covers admin login/access control, overview navigation, filters, and sign-out by default. Seeded mutation flows (user suspend/reactivate, job hide/unhide/close/reopen, category create/rename/delete, custom skill promote/delete) require explicit test Supabase credentials plus `ADMIN_E2E_ALLOW_MUTATIONS=1`. The broadcast send test is extra guarded because it fans out notifications; run it only in disposable staging/local data with `ADMIN_E2E_ALLOW_BROADCASTS=1`.

```bash
ADMIN_E2E_BASE_URL=https://talentsouq-admin.vercel.app \
ADMIN_E2E_EMAIL=<admin-email> \
ADMIN_E2E_PASSWORD=<admin-password> \
pnpm --filter @talentsouq/admin e2e
```

Screenshots are saved under `apps/admin/e2e/screenshots/`. See `apps/admin/e2e/README.md` for seeded local-run details and native mobile E2E notes.
