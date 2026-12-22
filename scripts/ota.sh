#!/usr/bin/env bash
# Over-the-air (OTA) updates for the production app, as a staged rollout.
#
#   scripts/ota.sh publish "What changed"   publish to 10% of users (OTA_ROLLOUT=25 to change)
#   scripts/ota.sh status                   the last 5 updates on production
#   scripts/ota.sh promote [GROUP]          raise an update to 100% (default: the newest)
#   scripts/ota.sh rollback                 undo the newest update (see below)
#
# rollback: if the newest update is still a partial rollout, it is reverted, so
# everyone gets the previous update again. If it is already at 100%, the update
# before it is republished on top. Either way, phones pick it up on next launch.
#
# OTAs only change JavaScript and images. Anything native (a new package with
# native code, app.json permissions, icons, splash) needs a store build:
# see docs/launch-readiness/RELEASE-CHECKLIST.md.
set -euo pipefail

SELF="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
cd "$(dirname "$0")/../apps/mobile"
EAS=(npx -y eas-cli@23.1.0)
CHANNEL=production
ROLLOUT="${OTA_ROLLOUT:-10}"

die() { printf "\033[1;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }
ok() { printf "\033[1;32m✓ %s\033[0m\n" "$1"; }

# Newest-first group ids on the production branch.
groups() {
  "${EAS[@]}" update:list --branch "$CHANNEL" --json --limit "${1:-5}" --non-interactive 2>/dev/null |
    node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{for(const u of JSON.parse(s).currentPage??[])console.log(u.group)})'
}

case "${1:-}" in
  publish)
    MESSAGE="${2:-}"
    [ -n "$MESSAGE" ] || die 'Say what changed: scripts/ota.sh publish "Fix the apply button"'
    [[ "$ROLLOUT" =~ ^[0-9]+$ ]] && [ "$ROLLOUT" -ge 1 ] && [ "$ROLLOUT" -le 100 ] || die "OTA_ROLLOUT must be 1-100."
    "${EAS[@]}" update --channel "$CHANNEL" --environment production --non-interactive \
      --rollout-percentage "$ROLLOUT" --message "$MESSAGE"
    ok "Published to $ROLLOUT% of users."
    echo "Watch crashes for an hour or so (Expo dashboard, Sentry), then:"
    echo "  scripts/ota.sh promote     # everyone"
    echo "  scripts/ota.sh rollback    # undo"
    ;;
  status)
    "${EAS[@]}" update:list --branch "$CHANNEL" --limit 5 --non-interactive
    ;;
  promote)
    GROUP="${2:-$(groups 1 | head -1)}"
    [ -n "$GROUP" ] || die "No update found on $CHANNEL."
    "${EAS[@]}" update:edit "$GROUP" --rollout-percentage 100 --non-interactive
    ok "Update $GROUP now goes to everyone."
    ;;
  rollback)
    G=()
    while IFS= read -r line; do G+=("$line"); done < <(groups 2)
    [ "${#G[@]}" -ge 1 ] || die "No update found on $CHANNEL."
    if "${EAS[@]}" update:revert-update-rollout --group "${G[0]}" --non-interactive \
        --message "Rollback of ${G[0]}" 2>/dev/null; then
      ok "Partial rollout ${G[0]} reverted."
    else
      [ "${#G[@]}" -ge 2 ] || die "Nothing earlier to roll back to. Use: npx -y eas-cli@23.1.0 update:roll-back-to-embedded --channel $CHANNEL"
      "${EAS[@]}" update:republish --group "${G[1]}" --non-interactive \
        --message "Rollback to ${G[1]}"
      ok "Republished the previous update (${G[1]}) to everyone."
    fi
    ;;
  *)
    sed -n '2,15p' "$SELF" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
