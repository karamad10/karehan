#!/usr/bin/env bash
# Prove a database backup restores: decrypt it, load it into a throwaway
# Postgres container (never the local dev stack, never production), and check
# that every table has exactly the rows the backup holds.
#
#   scripts/backup/restore-check.sh                  the newest backup
#   scripts/backup/restore-check.sh FILE.tar.gz.enc  a given backup
#   KEEP=1 scripts/backup/restore-check.sh           leave the container running
#                                                    to look at or copy data from
set -euo pipefail

DEST="${BACKUP_DIR:-$HOME/TalentSouqBackups}"
KEY="${BACKUP_KEY_FILE:-$HOME/.talentsouq-backup.key}"
IMAGE="${RESTORE_IMAGE:-public.ecr.aws/supabase/postgres:17.6.1.165}" # production runs 17.6
NAME=ts-restore-check
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*"; }
die() { log "RESTORE CHECK FAILED: $1"; exit 1; }

FILE="${1:-$(ls -1t "$DEST"/db/talentsouq-db-*.enc 2>/dev/null | head -1)}"
[ -n "$FILE" ] && [ -f "$FILE" ] || die "no backup file found in $DEST/db"
[ -s "$KEY" ] || die "the key file $KEY is missing"
docker info >/dev/null 2>&1 || die "Docker is not running"

umask 077
WORK="$(mktemp -d)"
cleanup() {
  rm -rf "$WORK"
  [ "${KEEP:-0}" = "1" ] || docker rm -f "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

log "Checking $(basename "$FILE")"
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -pass "file:$KEY" -in "$FILE" | tar -xzf - -C "$WORK" \
  || die "could not decrypt (wrong key?) or unpack"
for f in roles managed schema data; do [ -s "$WORK/$f.sql" ] || die "$f.sql is missing from the backup"; done

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" "$IMAGE" >/dev/null || die "could not start $IMAGE"
ready=0
for _ in $(seq 1 90); do
  if docker exec "$NAME" psql -U supabase_admin -h 127.0.0.1 -d postgres -Atc "select 1" >/dev/null 2>&1; then ready=1; break; fi
  sleep 2
done
[ "$ready" = 1 ] || die "the throwaway database did not start"
sleep 3 # the image finishes its own setup scripts just after it starts answering

psql_in() { docker exec -i "$NAME" psql -U supabase_admin -h 127.0.0.1 -d postgres -q -X "$@"; }

# Order matters. The image ships an older auth schema, so drop it and load
# production's. auth/storage triggers and policies point at public objects, so
# that file runs again after the public schema; its second pass only adds what
# failed the first time (the rest is "already exists", ignored).
psql_in -v ON_ERROR_STOP=1 -c "drop schema if exists auth cascade; drop schema if exists storage cascade;" >/dev/null 2>&1 \
  || die "could not reset the throwaway database"
psql_in -v ON_ERROR_STOP=1 < "$WORK/roles.sql" > "$WORK/roles.log" 2>&1 || die "roles: $(grep -m1 ERROR "$WORK/roles.log")"
psql_in < "$WORK/managed.sql" > /dev/null 2>&1 || true
psql_in -v ON_ERROR_STOP=1 < "$WORK/schema.sql" > "$WORK/schema.log" 2>&1 || die "schema: $(grep -m1 ERROR "$WORK/schema.log")"
psql_in < "$WORK/managed.sql" > /dev/null 2>&1 || true
{ echo "set session_replication_role = replica;"; cat "$WORK/data.sql"; } |
  psql_in -v ON_ERROR_STOP=1 > "$WORK/data.log" 2>&1 || die "data: $(grep -m1 ERROR "$WORK/data.log")"

# Rows each table should have: the lines of its COPY block in the dump.
awk '
  /^COPY / { t = $2; n = 0; inblock = 1; next }
  inblock && /^\\\.$/ { print t, n; inblock = 0; next }
  inblock { n++ }
' "$WORK/data.sql" > "$WORK/expected.txt"
[ -s "$WORK/expected.txt" ] || die "the backup holds no table data"

sql=""
while read -r table n; do
  sql+="select '$table' as t, count(*) as n from $table union all "
done < "$WORK/expected.txt"
psql_in -At -F ' ' -c "${sql% union all };" > "$WORK/actual.txt" || die "could not count restored rows"

if ! diff <(sort "$WORK/expected.txt") <(sort "$WORK/actual.txt") > "$WORK/diff.txt"; then
  die "row counts differ after restore: $(tr '\n' ' ' < "$WORK/diff.txt" | cut -c1-300)"
fi

# The sign-up trigger links auth.users to profiles; without it new accounts break.
[ "$(psql_in -Atc "select count(*) from pg_trigger where tgname = 'on_auth_user_created'")" = 1 ] \
  || die "the sign-up trigger on auth.users is missing"

tables=$(wc -l < "$WORK/expected.txt" | tr -d ' ')
rows=$(awk '{s += $2} END {print s}' "$WORK/expected.txt")
users=$(grep -E '^"auth"\."users" ' "$WORK/expected.txt" | awk '{print $2}')
log "Restore check passed: $tables tables, $rows rows, ${users:-0} accounts."
[ "${KEEP:-0}" = "1" ] && log "Container $NAME left running: docker exec -it $NAME psql -U supabase_admin -d postgres"
exit 0
