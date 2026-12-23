#!/usr/bin/env bash
# See or change the size of the production database. Supabase bills by the hour,
# so a bigger size only costs money while it is on.
#
#   scripts/db-size.sh status        size now, how busy it is, prices
#   scripts/db-size.sh set large     change size (micro, small, medium, large, xlarge)
#
# A change takes the app offline for about 2 minutes. Uses SUPABASE_ACCESS_TOKEN,
# or the Supabase CLI's sign-in from the Mac keychain.
set -euo pipefail

REF=mosozzwqubqrbarrpijn
API="https://api.supabase.com/v1/projects/$REF"
die() { echo "✗ $1" >&2; exit 1; }

token() {
  local t="${SUPABASE_ACCESS_TOKEN:-$(security find-generic-password -s "Supabase CLI" -w)}"
  case "$t" in go-keyring-base64:*) printf %s "${t#go-keyring-base64:}" | base64 -d ;; *) printf %s "$t" ;; esac
}

status() {
  curl -fsS -H "Authorization: Bearer $T" "$API/billing/addons" | node -e '
    const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const now = d.selected_addons.find((a) => a.type === "compute_instance")?.variant;
    console.log(`Size now: ${now?.name ?? "default"} ${now?.price.description ?? ""}`);
    const all = d.available_addons.find((a) => a.type === "compute_instance").variants;
    for (const v of all.slice(0, 5)) console.log(`  ${v.id.slice(3).padEnd(8)} ${v.price.description}`);'
  # A database too busy to answer is the reason to resize it, so this may fail.
  reading || echo "Load: no reading"
}

reading() {
  local key
  key=$(curl -fsS -H "Authorization: Bearer $T" "$API/api-keys?reveal=true" |
    node -e 'console.log(JSON.parse(require("fs").readFileSync(0, "utf8")).find((k) => k.name === "service_role").api_key)')
  curl -fsS --max-time 15 -u "service_role:$key" "https://$REF.supabase.co/customer/v1/privileged/metrics" |
    node --input-type=module -e "
      import { readFileSync } from 'node:fs';
      import { databaseLoad } from '$ROOT/supabase/functions/_shared/ops-health.ts';
      const d = databaseLoad(readFileSync(0, 'utf8'));
      console.log(d ? \`Busy: \${Math.round(d.load * 100)}%   Memory free: \${Math.round(d.freeMemory * 100)}%\` : 'Load: no reading');" 2>/dev/null
}

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
case "${1:-}" in
  status) T=$(token); status ;;
  set)
    case "${2:-}" in micro|small|medium|large|xlarge) ;; *) die "Choose micro, small, medium, large or xlarge." ;; esac
    T=$(token)
    status
    printf 'Change to %s? This changes the bill and takes the app offline for about 2 minutes. Type yes: ' "$2"
    read -r answer
    [ "$answer" = yes ] || die "Nothing changed."
    curl -fsS -X PATCH -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
      -d "{\"addon_type\":\"compute_instance\",\"addon_variant\":\"ci_$2\"}" "$API/billing/addons"
    echo "Asked for $2. Check in a few minutes with: scripts/db-size.sh status"
    ;;
  *) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
