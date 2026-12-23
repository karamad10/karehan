#!/usr/bin/env bash
# One command for the production-like local test environment.
#
#   scripts/e2e.sh up      start everything (idempotent) and print the env file path
#   scripts/e2e.sh reset   wipe and reseed the local database (migrations + seed.sql)
#   scripts/e2e.sh down    stop the mocks, stripe-mock and the functions server
#   scripts/e2e.sh env     print the env vars tests need (source-able)
#
# "up" gives you:
#   - local Supabase (CLI pinned to the version deploy.sh uses)
#   - every Edge Function served from this checkout, with FAKE provider keys and
#     outside calls sent to tools/e2e-mocks (AI, email, push, news) and the
#     stripe-mock container (Stripe). Nothing real is ever called or charged.
#   - Vault settings so database triggers (emails, push, AI) reach those functions
#
# Everything it writes is gitignored (.e2e/, supabase/functions/.env.e2e).
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
STATE="$ROOT/.e2e"
mkdir -p "$STATE"

SUPABASE=(npx -y supabase@2.116.0)
# config.toml holds the production mail provider. Locally, sign-in emails go to
# the test mailbox (Mailpit) instead; without this they aren't delivered at all.
export SUPABASE_AUTH_EMAIL_SMTP_ENABLED=false
MOCKS_PORT="${E2E_MOCKS_PORT:-54400}"
STRIPE_MOCK_PORT="${E2E_STRIPE_MOCK_PORT:-12111}"
STRIPE_MOCK_IMAGE="stripe/stripe-mock:v0.197.0"
STRIPE_MOCK_CONTAINER="talentsouq-e2e-stripe-mock"
FUNCTIONS_ENV="$ROOT/supabase/functions/.env.e2e"
# Fixed, fake test secrets. They only ever exist on this machine or a CI runner.
STRIPE_WEBHOOK_SECRET="whsec_e2e_stripe_webhook_secret"
RESEND_WEBHOOK_SECRET="whsec_ZTJlLXJlc2VuZC13ZWJob29rLXNlY3JldC0wMDAwMDA="
AI_ACK_SECRET="e2e-ai-ack-secret"
MONITOR_SECRET="e2e-monitor-secret"

say() { printf "\n\033[1;36m▶ %s\033[0m\n" "$1"; }
ok() { printf "\033[1;32m✓ %s\033[0m\n" "$1"; }
die() { printf "\n\033[1;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }

status_env() {
  "${SUPABASE[@]}" status -o env 2>/dev/null | sed -E 's/^([A-Z_]+)="(.*)"$/\1=\2/'
}
get() { status_env | grep "^$1=" | head -1 | cut -d= -f2-; }

wait_for() {
  local url="$1" name="$2"
  for _ in $(seq 1 60); do
    curl -s -o /dev/null --max-time 2 "$url" && return 0
    sleep 1
  done
  die "$name did not come up at $url"
}

start_supabase() {
  docker info >/dev/null 2>&1 || die "Docker isn't running. Start Docker Desktop and retry."
  if "${SUPABASE[@]}" status >/dev/null 2>&1; then
    ok "Local Supabase already running."
  else
    say "Starting local Supabase"
    "${SUPABASE[@]}" start -x studio,imgproxy,logflare,vector,supavisor
  fi
}

start_mocks() {
  local service_key="$1"
  if curl -s --max-time 2 "http://127.0.0.1:$MOCKS_PORT/__mock/health" >/dev/null; then
    ok "Provider mocks already running on :$MOCKS_PORT."
  else
    say "Starting provider mocks on :$MOCKS_PORT"
    E2E_SUPABASE_URL="http://127.0.0.1:54321" E2E_SERVICE_ROLE_KEY="$service_key" E2E_MAILPIT_URL="http://127.0.0.1:54324" \
      nohup node "$ROOT/tools/e2e-mocks/server.mjs" --port "$MOCKS_PORT" >"$STATE/mocks.log" 2>&1 &
    echo $! >"$STATE/mocks.pid"
    wait_for "http://127.0.0.1:$MOCKS_PORT/__mock/health" "Provider mocks"
  fi
  if docker ps --format '{{.Names}}' | grep -qx "$STRIPE_MOCK_CONTAINER"; then
    ok "stripe-mock already running on :$STRIPE_MOCK_PORT."
  else
    say "Starting stripe-mock on :$STRIPE_MOCK_PORT"
    docker rm -f "$STRIPE_MOCK_CONTAINER" >/dev/null 2>&1 || true
    docker run -d --rm --name "$STRIPE_MOCK_CONTAINER" -p "$STRIPE_MOCK_PORT:12111" "$STRIPE_MOCK_IMAGE" >/dev/null
    wait_for "http://127.0.0.1:$STRIPE_MOCK_PORT/v1/customers" "stripe-mock"
  fi
}

write_functions_env() {
  local service_key="$1"
  # host.docker.internal: the Edge Functions run in a container and reach the
  # mocks on this machine (the Supabase CLI maps it on Linux runners too).
  cat >"$FUNCTIONS_ENV" <<EOF
# Written by scripts/e2e.sh. Fake keys only; outside calls go to local mocks.
E2E_MOCK_PROVIDERS_URL=http://host.docker.internal:$MOCKS_PORT
E2E_STRIPE_MOCK_URL=http://host.docker.internal:$STRIPE_MOCK_PORT
ANTHROPIC_API_KEY=e2e-fake-anthropic-key
VOYAGEAI_API_KEY=e2e-fake-voyage-key
RESEND_API_KEY=e2e-fake-resend-key
RESEND_WEBHOOK_SECRET=$RESEND_WEBHOOK_SECRET
MONITOR_SECRET=$MONITOR_SECRET
ALERT_EMAIL_TO=alerts@talentsouq.test
NTFY_TOPIC=e2e-topic
MONITOR_EMAIL=monitor@talentsouq.test
MONITOR_PASSWORD=TestData!2026
STRIPE_SECRET_KEY=sk_test_123
STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET
STRIPE_PRICE_STARTER_YEARLY=price_e2e_starter_yearly
STRIPE_PRICE_STARTER_MONTHLY=price_e2e_starter_monthly
STRIPE_PRICE_PROFESSIONAL_YEARLY=price_e2e_professional_yearly
STRIPE_PRICE_PROFESSIONAL_MONTHLY=price_e2e_professional_monthly
STRIPE_PRICE_BUSINESS_YEARLY=price_e2e_business_yearly
STRIPE_PRICE_BUSINESS_MONTHLY=price_e2e_business_monthly
STRIPE_PRICE_BASIC_UPFRONT=price_e2e_basic_upfront
STRIPE_PRICE_BASIC_INSTALLMENTS=price_e2e_basic_installments
STRIPE_PRICE_PREMIUM_UPFRONT=price_e2e_premium_upfront
STRIPE_PRICE_PREMIUM_INSTALLMENTS=price_e2e_premium_installments
STRIPE_PRICE_SOLO_STARTER=price_e2e_solo_starter
STRIPE_PRICE_SOLO_GROWTH=price_e2e_solo_growth
STRIPE_PRICE_SOLO_PRO=price_e2e_solo_pro
STRIPE_PRICE_TOPUP_SEARCH_25=price_e2e_topup_search_25
STRIPE_PRICE_TOPUP_UNLOCK_25=price_e2e_topup_unlock_25
STRIPE_PRICE_TOPUP_DOWNLOAD_25=price_e2e_topup_download_25
AI_ACK_SECRET=$AI_ACK_SECRET
SEND_EMAIL_SECRET=$service_key
SEND_PUSH_SECRET=$service_key
EOF
}

start_functions() {
  local service_key="$1"
  if [ -f "$STATE/functions.pid" ] && kill -0 "$(cat "$STATE/functions.pid")" 2>/dev/null; then
    ok "Functions server already running (restart with: scripts/e2e.sh down && scripts/e2e.sh up)."
    return
  fi
  write_functions_env "$service_key"
  say "Serving Edge Functions with test secrets"
  nohup "${SUPABASE[@]}" functions serve --env-file "$FUNCTIONS_ENV" >"$STATE/functions.log" 2>&1 &
  echo $! >"$STATE/functions.pid"
  # Any function answering (even 401) means the runtime is up.
  for _ in $(seq 1 90); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 -X POST "http://127.0.0.1:54321/functions/v1/job-news" || true)"
    [ "$code" != "000" ] && [ "$code" != "502" ] && [ "$code" != "503" ] && { ok "Functions are serving."; return; }
    sleep 2
  done
  tail -30 "$STATE/functions.log" >&2
  die "Edge Functions did not start (log: .e2e/functions.log)."
}

configure_vault() {
  local service_key="$1"
  local kong="http://supabase_kong_karehan:8000/functions/v1"
  say "Pointing database triggers at the local functions (Vault)"
  "${SUPABASE[@]}" db query --local "
    do \$\$
    declare
      s record;
    begin
      for s in select * from (values
        ('app.send_email_url', '$kong/send-email'),
        ('app.send_email_key', '$service_key'),
        ('app.send_push_url',  '$kong/send-push'),
        ('app.send_push_key',  '$service_key'),
        ('app.ai_match_url',   '$kong/ai-weekly-match'),
        ('app.ai_match_key',   '$service_key'),
        ('app.ai_embed_url',   '$kong/ai-embed-job'),
        ('app.ai_embed_key',   '$service_key'),
        ('app.ai_ack_url',     '$kong/ai-response-manager'),
        ('app.ai_ack_key',     '$AI_ACK_SECRET'),
        ('app.job_match_email_url', '$kong/job-match-email')
      ) as v(name, value) loop
        if exists (select 1 from vault.secrets where name = s.name) then
          perform vault.update_secret((select id from vault.secrets where name = s.name), s.value);
        else
          perform vault.create_secret(s.value, s.name);
        end if;
      end loop;
      -- The tests call ops-alert themselves; a scheduled run in between would upset the counts.
      perform cron.unschedule(jobname) from cron.job where jobname like 'ops-alert%';
    end \$\$;" >/dev/null
  ok "Vault settings written."
}

print_env() {
  local api anon service
  api="$(get API_URL)"; anon="$(get ANON_KEY)"; service="$(get SERVICE_ROLE_KEY)"
  [ -n "$service" ] || die "Local Supabase is not running. Run: scripts/e2e.sh up"
  cat <<EOF
SUPABASE_URL=$api
SUPABASE_ANON_KEY=$anon
SUPABASE_SERVICE_ROLE_KEY=$service
NEXT_PUBLIC_SUPABASE_URL=$api
NEXT_PUBLIC_SUPABASE_ANON_KEY=$anon
ADMIN_E2E_SUPABASE_URL=$api
ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY=$service
ADMIN_E2E_EMAIL=test-admin-01@talentsouq.test
ADMIN_E2E_PASSWORD=TestData!2026
ADMIN_E2E_TOTP_SECRET=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP
ADMIN_E2E_ALLOW_MUTATIONS=1
E2E_FUNCTIONS_URL=$api/functions/v1
E2E_MOCKS_URL=http://127.0.0.1:$MOCKS_PORT
E2E_MAILPIT_URL=http://127.0.0.1:54324
E2E_STRIPE_WEBHOOK_SECRET=$STRIPE_WEBHOOK_SECRET
E2E_RESEND_WEBHOOK_SECRET=$RESEND_WEBHOOK_SECRET
E2E_AI_ACK_SECRET=$AI_ACK_SECRET
E2E_MONITOR_SECRET=$MONITOR_SECRET
EOF
}

cmd="${1:-up}"
case "$cmd" in
  up)
    start_supabase
    service_key="$(get SERVICE_ROLE_KEY)"
    [ -n "$service_key" ] || die "Could not read the local service-role key."
    start_mocks "$service_key"
    configure_vault "$service_key"
    start_functions "$service_key"
    print_env >"$STATE/env"
    ok "Test environment ready. Load it with: set -a; . .e2e/env; set +a"
    ;;
  reset)
    say "Resetting the local database (migrations + seed)"
    "${SUPABASE[@]}" db reset
    configure_vault "$(get SERVICE_ROLE_KEY)"
    ;;
  down)
    for f in mocks functions; do
      if [ -f "$STATE/$f.pid" ]; then kill "$(cat "$STATE/$f.pid")" 2>/dev/null || true; rm -f "$STATE/$f.pid"; fi
    done
    pkill -f "supabase@2.116.0 functions serve" 2>/dev/null || true
    docker rm -f "$STRIPE_MOCK_CONTAINER" >/dev/null 2>&1 || true
    ok "Mocks, stripe-mock and the functions server stopped (Supabase keeps running; 'pnpm stop' stops it)."
    ;;
  env)
    print_env
    ;;
  *)
    die "Usage: scripts/e2e.sh up|reset|down|env"
    ;;
esac
