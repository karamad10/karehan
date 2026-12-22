#!/usr/bin/env bash
# Nightly encrypted backup of the production database to this Mac, then a test
# restore to prove the backup works. Storage files are added on Sundays (or
# with --storage). See docs/launch-readiness/BACKUPS.md.
#
#   scripts/backup/backup.sh            database (+ storage on Sundays)
#   scripts/backup/backup.sh --storage  database and storage now
#
# Backups never leave this Mac. They hold personal data: keep the folder
# private and the key offline.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
DEST="${BACKUP_DIR:-$HOME/TalentSouqBackups}"
KEY="${BACKUP_KEY_FILE:-$HOME/.talentsouq-backup.key}"
KEEP_DB="${BACKUP_KEEP_DB:-30}"
KEEP_STORAGE="${BACKUP_KEEP_STORAGE:-8}"
EXPECTED_REF="mosozzwqubqrbarrpijn"
BUCKETS=(avatars company-logos company-media cvs downloads post-images)
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*"; }
notify() { osascript -e "display notification \"$1\" with title \"TalentSouq backup\"" >/dev/null 2>&1 || true; }
fail() { log "FAILED: $1"; notify "FAILED: $1"; exit 1; }
sb() { npx -y supabase@2.116.0 "$@" > "$WORK/cli.log" 2>&1 || { tail -5 "$WORK/cli.log"; return 1; }; }

umask 077
mkdir -p "$DEST/db" "$DEST/storage"
chmod 700 "$DEST"

if [ ! -s "$KEY" ]; then
  openssl rand -base64 48 > "$KEY"
  chmod 600 "$KEY"
  log "Created a new encryption key at $KEY. Copy it somewhere safe and offline NOW: without it the backups can't be opened."
  notify "New backup key created. Copy ~/.talentsouq-backup.key somewhere safe."
fi

# Runs without the repo (launchd can't read ~/Desktop), so name the project
# explicitly instead of relying on `supabase link`.
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cd "$WORK"
STAMP="$(date +%Y-%m-%dT%H%M)"

encrypt() { # dir -> file
  tar -czf - -C "$1" . | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -md sha256 -pass "file:$KEY" -out "$2.part"
  mv "$2.part" "$2"
}
prune() { # dir prefix keep
  ls -1t "$1"/"$2"-*.enc 2>/dev/null | tail -n +"$(( $3 + 1 ))" | while read -r old; do rm -f "$old"; log "Removed old backup $(basename "$old")"; done
}

log "Dumping the production database"
mkdir "$WORK/db"
sb db dump --project-ref "$EXPECTED_REF" --role-only -f "$WORK/db/roles.sql" || fail "roles dump"
sb db dump --project-ref "$EXPECTED_REF" -s auth,storage -f "$WORK/db/managed.sql" || fail "auth/storage schema dump"
sb db dump --project-ref "$EXPECTED_REF" -f "$WORK/db/schema.sql" || fail "schema dump"
sb db dump --project-ref "$EXPECTED_REF" --data-only --use-copy -f "$WORK/db/data.sql" || fail "data dump"
for f in roles managed schema data; do [ -s "$WORK/db/$f.sql" ] || fail "$f.sql is empty"; done
printf 'project=%s\ncreated=%s\n' "$EXPECTED_REF" "$STAMP" > "$WORK/db/manifest.txt"
DB_FILE="$DEST/db/talentsouq-db-$STAMP.tar.gz.enc"
encrypt "$WORK/db" "$DB_FILE"
log "Saved $(basename "$DB_FILE") ($(du -h "$DB_FILE" | cut -f1))"
prune "$DEST/db" talentsouq-db "$KEEP_DB"

if [ "${1:-}" = "--storage" ] || [ "$(date +%u)" = "7" ]; then
  log "Copying storage files"
  mkdir "$WORK/storage"
  for b in "${BUCKETS[@]}"; do
    sb storage cp -r "ss:///$b" "$WORK/storage/$b" --experimental --project-ref "$EXPECTED_REF" || fail "storage copy of $b"
  done
  log "Copied $(find "$WORK/storage" -type f | wc -l | tr -d ' ') files"
  ST_FILE="$DEST/storage/talentsouq-storage-$STAMP.tar.gz.enc"
  encrypt "$WORK/storage" "$ST_FILE"
  log "Saved $(basename "$ST_FILE") ($(du -h "$ST_FILE" | cut -f1))"
  prune "$DEST/storage" talentsouq-storage "$KEEP_STORAGE"
fi

log "Test-restoring the new backup"
if "$HERE/restore-check.sh" "$DB_FILE"; then
  date '+%F %T' > "$DEST/last-good-backup"
  log "Backup done and restore check passed"
else
  fail "the restore check of $(basename "$DB_FILE") did not pass (the backup file is kept)"
fi
