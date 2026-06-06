# Karehan Admin

Super-admin dashboard for Karehan (Next.js App Router). Moderation (users/jobs), analytics overview, content management, and push broadcasts. Auth is Supabase email/password gated to the `admin` role; all privileged reads/writes run server-side with the service-role key.

## Run locally
From the repo root: `pnpm dev:admin` (boots local Supabase + writes env + runs the app at http://localhost:3000). Needs an `admin`-role user — see the root README / `docs/launch/launch-readiness.md`.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`.

For local development, `pnpm dev:admin` writes `apps/admin/.env.local` from the local Supabase stack. For hosted UAT, point these values at the hosted Karehan Supabase project (`mosozzwqubqrbarrpijn`) and keep `SUPABASE_SERVICE_ROLE_KEY` server-only.

The admin dashboard has no Stripe secret key. It only reads subscription rows and uses `ADMIN_PRO_MONTHLY_PRICE` / `ADMIN_PRO_YEARLY_PRICE` for dashboard MRR estimates.
