#!/usr/bin/env bash
# Launch-week load test on the local stack (never production).
#   tools/load-test/run.sh seed [1000]  load 20,000 seekers and 10,000 jobs, or the number given
#   tools/load-test/run.sh run 1       1× launch week
#   tools/load-test/run.sh run 3       3× launch week
# Needs: scripts/e2e.sh up. k6 runs in Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=supabase_db_karehan
STATE="$PWD/.e2e/load"; mkdir -p "$STATE"

case "${1:-}" in
  seed)
    docker exec -i "$DB" psql -U supabase_admin -d postgres -q -v jobs="${2:-10000}" < tools/load-test/seed.sql
    echo "${2:-10000}" > "$STATE/jobs"
    ;;
  run)
    # Same size as production: Supabase "Micro", 2 shared CPUs and 1 GB.
    docker update --cpus "${DB_CPUS:-2}" --memory "${DB_MEMORY:-1g}" --memory-swap "${DB_MEMORY:-1g}" "$DB" >/dev/null
    full() { docker update --cpus "$(docker info --format '{{.NCPU}}')" --memory "$(docker info --format '{{.MemTotal}}')" --memory-swap "$(docker info --format '{{.MemTotal}}')" "$DB" >/dev/null; }
    trap full EXIT
    eval "$(npx -y supabase@2.116.0 status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|JWT_SECRET)=')"
    case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) echo "Not a local database: $API_URL" >&2; exit 1 ;; esac
    X="${2:-1}"
    # The columns the app really asks for (JOB_COLUMNS='*' shows what it cost before).
    COLUMNS_NOW=$(grep -oE '"id, [^"]+"' packages/shared/src/job-columns.ts | tr -d '" '),description,description_ar
    # Each run applies with other people, or a second run would only meet "already applied".
    OFFSET=$(cat "$STATE/offset" 2>/dev/null || echo 0); echo $(((OFFSET + 400) % 4800)) > "$STATE/offset"
    # k6 runs next to the services and skips the local gateway: that one container
    # drops connections under load, and production doesn't use it.
    docker run --rm -i --network supabase_network_karehan -v "$STATE:/out" grafana/k6:1.4.0 run --quiet \
      -e REST_URL=http://supabase_rest_karehan:3000 -e AUTH_URL=http://supabase_auth_karehan:9999 -e FUNCTIONS_URL=http://supabase_edge_runtime_karehan:8081 \
      -e ANON_KEY="$ANON_KEY" -e JWT_SECRET="$JWT_SECRET" -e X="$X" -e JOBS="$(cat "$STATE/jobs")" -e OFFSET="$OFFSET" \
      -e DURATION="${DURATION:-60s}" -e JOB_COLUMNS="${JOB_COLUMNS:-$COLUMNS_NOW}" -e OUT="/out/${LABEL:-run}-${X}x.json" - < tools/load-test/k6.js
    ;;
  *) sed -n 2,6p "$0"; exit 1 ;;
esac
