#!/usr/bin/env bash
# Run the Maestro flows against the local stack on a booted iOS simulator.
#   pnpm e2e:mobile:ios            (from the repo root)
# Needs: scripts/e2e.sh up, a Release simulator build installed
# (EXUpdatesEnabled is false in local prebuilds, so it never pulls a production
# update), Java 17 and the Maestro CLI.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
set -a; . "$root/.e2e/env"; set +a
node "$here/fixtures.mjs" setup
trap 'node "$here/fixtures.mjs" teardown' EXIT
set -a; . "$root/.e2e/maestro.env"; set +a
mkdir -p "$root/.e2e/maestro-output"
maestro test "$here" \
  -e SEEKER_EMAIL="$SEEKER_EMAIL" -e EMPLOYER_EMAIL="$EMPLOYER_EMAIL" -e PASSWORD="$PASSWORD" \
  -e JOB_TITLE="$JOB_TITLE" -e SUPABASE_URL="$SUPABASE_URL" -e SERVICE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
  --test-output-dir "$root/.e2e/maestro-output" "$@"
