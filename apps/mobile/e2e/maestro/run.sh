#!/usr/bin/env bash
# Run the Maestro flows against the local stack on a booted iOS simulator.
#   pnpm e2e:mobile:ios                                  (all flows, from the repo root)
#   pnpm e2e:mobile:ios apps/mobile/e2e/maestro/seeker   (one folder or file)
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
# Pin the booted iOS simulator: Maestro otherwise takes the first device it
# finds, which can be an Android emulator from another project.
device="${MAESTRO_DEVICE:-$(xcrun simctl list devices booted -j | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{const d=Object.values(JSON.parse(s).devices).flat();const p=d.find(x=>x.name==="TS-E2E iPhone")||d[0];if(p)console.log(p.udid)})')}"
[ -n "$device" ] || { echo "No booted iOS simulator. Boot one (see README)." >&2; exit 1; }
# Flow files or folders as arguments run just those; otherwise all of them.
targets=("$here")
if [ $# -gt 0 ] && [ -e "$1" ]; then targets=(); while [ $# -gt 0 ] && [ -e "$1" ]; do targets+=("$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"); shift; done; fi
maestro --device "$device" test "${targets[@]}" \
  -e SEEKER_EMAIL="$SEEKER_EMAIL" -e EMPLOYER_EMAIL="$EMPLOYER_EMAIL" -e PASSWORD="$PASSWORD" \
  -e JOB_TITLE="$JOB_TITLE" \
  -e SEEKER_ID="$SEEKER_ID" -e EMPLOYER_ID="$EMPLOYER_ID" -e APPLICANT_ID="$APPLICANT_ID" -e APPLICANT_EMAIL="$APPLICANT_EMAIL" -e APPLICATION_ID="$APPLICATION_ID" -e THREAD_ID="$THREAD_ID" \
  -e SIGNUP_EMAIL="$SIGNUP_EMAIL" -e DELETE_EMAIL="$DELETE_EMAIL" -e DELETE_ID="$DELETE_ID" -e POST_TITLE="$POST_TITLE" -e RUN="$RUN" -e MAILPIT_URL="${MAILPIT_URL:-http://127.0.0.1:54324}" \
  -e SUPABASE_URL="$SUPABASE_URL" -e SERVICE_KEY="$SUPABASE_SERVICE_ROLE_KEY" \
  --test-output-dir "$root/.e2e/maestro-output" "$@"
