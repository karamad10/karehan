# Virus scanner (off until needed)

Decided 22 Dec 2026 (Q2): uploads get **strict checks** now
(`supabase/functions/_shared/file-check.ts`). This folder is the virus scanner
to switch on later, for example when a large employer's security
questionnaire asks for it. CVs are scanned on our own server, never sent to
another company.

## What it is

- `clamav`: the official ClamAV image. `freshclam` inside it updates the virus
  signatures several times a day.
- `scanner`: `server.mjs`, a small HTTP front: `POST /scan` with the file and
  `Authorization: Bearer $SCANNER_TOKEN` returns `{ clean, signature?, engine }`.
  Files are scanned in memory and never stored.
- `caddy`: HTTPS with an automatic certificate.

## Switch it on (about 30 minutes)

1. Rent a small server with **at least 2 GB RAM** (ClamAV's signatures need
   ~1.5 GB). For example Hetzner Cloud CX22 (4 GB, about €5/month), Ubuntu,
   with Docker installed.
2. Point a name at it, e.g. `scan.talentsouq.it.com` (DNS A record).
3. On the server: copy this folder, then create `.env`:
   ```
   SCANNER_TOKEN=<openssl rand -hex 32>
   SCANNER_DOMAIN=scan.talentsouq.it.com
   ```
   and run `docker compose up -d`. The first start downloads the signatures
   (2–5 minutes).
4. Check: `curl https://scan.talentsouq.it.com/health` → `{"ok":true}`.
5. Tell Supabase (the token from step 3):
   ```
   supabase secrets set SCANNER_URL=https://scan.talentsouq.it.com SCANNER_TOKEN=<token> --project-ref mosozzwqubqrbarrpijn
   ```
   From then on every upload that passes the strict checks is also scanned.
   Files that were already checked are not re-scanned.
6. Optional: `SCANNER_REQUIRED=true` makes uploads wait while the scanner is
   down (default: they pass on the strict checks alone and the outage is logged).

Test with the harmless EICAR test file: upload it as `cv.txt`; it is removed
and the seeker is told "flagged by our virus scanner".

## Develop

`node --test tools/clamav-scanner/server.test.mjs` (uses a fake clamd).
