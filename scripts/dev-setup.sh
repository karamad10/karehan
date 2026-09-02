#!/usr/bin/env bash
# Karehan local dev bootstrap — idempotent.
# Brings up everything needed to run the apps against a local Supabase stack:
#   1. installs deps (if missing)
#   2. starts the local Supabase stack (Docker)
#   3. applies migrations
#   4. writes the apps' .env files from the running stack's keys
# Safe to re-run anytime. Invoked by `pnpm setup` / `pnpm dev` / `pnpm dev:admin`.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"

say() { printf "\n\033[1;36m▶ %s\033[0m\n" "$1"; }
die() { printf "\n\033[1;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }

# Prefer a globally installed supabase CLI; otherwise use pnpm dlx.
SUPABASE="supabase"
command -v supabase >/dev/null 2>&1 || SUPABASE="pnpm dlx supabase"

# --- 1. deps ---------------------------------------------------------------
command -v pnpm >/dev/null 2>&1 || die "pnpm not found. Enable it with: corepack enable"
if [ ! -d "$ROOT/node_modules" ]; then
  say "Installing dependencies (pnpm install)…"
  pnpm install
else
  echo "✓ Dependencies present (skipping install). Run 'pnpm install' manually if you changed deps."
fi

# --- 2. Docker + Supabase --------------------------------------------------
if ! docker info >/dev/null 2>&1; then
  if [ "$(uname)" = "Darwin" ] && [ -d "/Applications/Docker.app" ]; then
    say "Docker isn't running. Starting Docker Desktop…"
    open -a Docker
    printf "Waiting for Docker to come up"
    for _ in $(seq 1 60); do
      docker info >/dev/null 2>&1 && break
      printf "."
      sleep 2
    done
    echo
    docker info >/dev/null 2>&1 || die "Docker Desktop didn't come up in time. Start it manually and re-run."
  else
    die "Docker isn't running. Start Docker Desktop and re-run."
  fi
fi

if $SUPABASE status >/dev/null 2>&1; then
  echo "✓ Local Supabase already running."
else
  say "Starting local Supabase stack (first run pulls Docker images — be patient)…"
  $SUPABASE start
fi

# --- 3. migrations ---------------------------------------------------------
say "Applying database migrations…"
$SUPABASE migration up

# --- 4. read keys + write .env files --------------------------------------
say "Reading local stack credentials…"
STATUS_ENV="$($SUPABASE status -o env 2>/dev/null || true)"
get() { printf '%s\n' "$STATUS_ENV" | grep "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }
API_URL="$(get API_URL)"
ANON_KEY="$(get ANON_KEY)"
SERVICE_ROLE_KEY="$(get SERVICE_ROLE_KEY)"

[ -n "$API_URL" ] || API_URL="http://127.0.0.1:54321"
[ -n "$ANON_KEY" ] || die "Couldn't read the anon key from 'supabase status -o env'. Run '$SUPABASE status' and set apps/mobile/.env by hand."

cat > "$ROOT/apps/mobile/.env" <<EOF
EXPO_PUBLIC_SUPABASE_URL=$API_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY
EOF
echo "✓ Wrote apps/mobile/.env"

cat > "$ROOT/apps/admin/.env.local" <<EOF
NEXT_PUBLIC_SUPABASE_URL=$API_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY
ADMIN_PRO_MONTHLY_PRICE=150
ADMIN_PRO_YEARLY_PRICE=1440
EOF
echo "✓ Wrote apps/admin/.env.local"

say "Setup complete."
cat <<EOF
  Local Supabase: $API_URL  (Studio: http://127.0.0.1:54323)
  Run the mobile app : pnpm dev         (then press i / a, or scan the QR in Expo Go)
  Run the admin web  : pnpm dev:admin   (http://localhost:3000)
  Stop everything    : pnpm stop

  Note: the admin needs an 'admin'-role user. Create one in Supabase Studio, or after
  signing up in the mobile app run in Studio's SQL editor:
    update public.profiles set role='admin' where email='you@example.com';
EOF
