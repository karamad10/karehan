# Karehan Admin

Super-admin dashboard for Karehan (Next.js App Router). Moderation (users/jobs), analytics overview, content management, and push broadcasts. Auth is Supabase email/password gated to the `admin` role; all privileged reads/writes run server-side with the service-role key.

## Run locally
From the repo root: `pnpm dev:admin` (boots local Supabase + writes env + runs the app at http://localhost:3000). Needs an `admin`-role user — see the root README / `docs/launch/launch-readiness.md`.

## Env
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-only), `ADMIN_PRO_MONTHLY_PRICE`, `ADMIN_PRO_YEARLY_PRICE`. See `.env.example`.
