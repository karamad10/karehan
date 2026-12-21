# Local test stack

A production-like copy of TalentSouq on your machine. It's free and never touches production: no real email, push, AI call or Stripe charge.

```bash
pnpm e2e:up                     # start everything (safe to re-run)
set -a; . .e2e/env; set +a      # load the URLs and keys tests need
pnpm test:stack                 # prove the wiring works
pnpm e2e:reset                  # wipe and reseed the local database
pnpm e2e:down                   # stop mocks, stripe-mock and the functions server
```

## What `pnpm e2e:up` starts

| Piece | Where | Notes |
| --- | --- | --- |
| Local Supabase | `http://127.0.0.1:54321` | Same migrations as production, plus `supabase/seed.sql`. Seeded users' password is in the seed header. |
| Edge Functions | `…/functions/v1/<name>` | All 23, served from this checkout with **fake** keys (`supabase/functions/.env.e2e`). |
| Provider mocks | `http://127.0.0.1:54400` | `server.mjs` stands in for Anthropic, Voyage, Resend, Expo Push and Google News. |
| stripe-mock | `http://127.0.0.1:12111` | Stripe's official mock API. Webhooks are signed locally with `stripe.mjs`. |
| Mailpit | `http://127.0.0.1:54324` | Catches the emails Supabase Auth sends (verify, reset). |
| Vault settings | local database | Database triggers (emails, push, AI) call the local functions. |

## How functions reach the mocks

`supabase/functions/_shared/providers.ts` sends outside calls to `E2E_MOCK_PROVIDERS_URL` (and Stripe to `E2E_STRIPE_MOCK_URL`), **but only when `SUPABASE_URL` is a local address**. Production's URL is `https://<ref>.supabase.co`, so even a mistakenly set secret can't redirect production.

## Mock controls

| Call | What it does |
| --- | --- |
| `GET /__mock/requests?provider=resend` | Everything a function "sent", oldest first |
| `POST /__mock/script {provider, status, body}` | The next call to that provider gets this response |
| `POST /__mock/fail {provider, status}` | Every call fails until reset (test error handling) |
| `POST /__mock/reset` | Clear recorded requests, scripts and failures |

AI calls that ask for structured output get a valid answer generated from their JSON schema. Embeddings are deterministic, and texts that share words score as similar.

## Fixtures (for Maestro flows and any HTTP-only runner)

| Call | Returns |
| --- | --- |
| `POST /__fixtures/user {role, confirmed?}` | `{id, email, password}`. Flagged `is_test_data`. Role is `job_seeker`, `employer` or `admin`. |
| `POST /__fixtures/job {employerId, title?, status?}` | `{id}` |
| `GET /__fixtures/mail?to=<email>` | Latest Supabase Auth email to that address: `{subject, text, links, code}` |
| `GET /__fixtures/rows?table=<t>&<col>=<val>&select=a,b` | Rows, read with the service key |
| `POST /__fixtures/delete-user {id}` | Removes a test user |

Fixtures only run against a local Supabase URL. Anything else is refused at startup.
