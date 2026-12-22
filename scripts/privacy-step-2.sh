#!/usr/bin/env bash
# Privacy step 2 (planned for Monday 28 December 2026): after this, nobody who is
# signed in can read a job seeker's email, phone, birth date or CV path directly.
# Plan, go/no-go rule and phone checks: docs/launch-readiness/RUNBOOK.md, section 15.
#
#   scripts/privacy-step-2.sh check      who still runs an old app version, and GO or WAIT
#   scripts/privacy-step-2.sh apply      dry run, then apply (asks first), then verify
#   scripts/privacy-step-2.sh verify     is the lock on in production?
#   scripts/privacy-step-2.sh rollback   open the columns again (asks first)
#
# "check" and "verify" only read. Nothing here prints names or email addresses.
set -euo pipefail
cd "$(dirname "$0")/.."

SUPABASE=(npx -y supabase@2.116.0)
MIGRATION=supabase/migrations/20261228090000_private_contact_columns_locked.sql

die() { printf "\033[1;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }
ok() { printf "\033[1;32m✓ %s\033[0m\n" "$1"; }

# Runs SQL that returns one row with one column "v", and prints the value.
value() {
  "${SUPABASE[@]}" db query --linked -o json "$1" 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
      const out = JSON.parse(s); const row = (out.rows ?? out)[0];
      if (!row || !("v" in row)) process.exit(1);
      console.log(row.v);
    })' || die "Couldn't read production. Is the Supabase CLI signed in and linked?"
}
confirm() {
  printf "%s Type yes to continue: " "$1"
  read -r answer
  [ "$answer" = "yes" ] || die "Stopped. Nothing was changed."
}

# An app from 22 Dec (group 940ad5e7) or later saves the phone's time zone when it
# opens. Older versions never did, so an empty time zone means an old version.
SEEN="from public.profiles p
  where p.role in ('job_seeker', 'employer') and not p.is_test_data and not p.is_demo
    and exists (select 1 from auth.sessions s
                 where s.user_id = p.id
                   and coalesce(s.refreshed_at, s.created_at::timestamp) >= '2026-12-23')"

check() {
  local seen behind
  seen=$(value "select count(*)::int as v $SEEN")
  behind=$(value "select count(*)::int as v $SEEN and p.timezone is null")
  echo "Opened TalentSouq since 23 Dec: $seen. Still on an old version: $behind."
  if [ "$seen" -lt 5 ]; then
    echo "WAIT: fewer than 5 people have opened it, so this says too little. Check again in 2 days."
    return 1
  elif [ $((behind * 10)) -gt "$seen" ]; then
    echo "WAIT: more than 1 in 10 are on an old version. Check again in 2 days."
    return 1
  fi
  ok "GO"
}

verify() {
  local open
  open=$(value "select count(*)::int as v from (values
      ('public.profiles', 'email'), ('public.job_seeker_profiles', 'phone'),
      ('public.job_seeker_profiles', 'date_of_birth'), ('public.job_seeker_profiles', 'cv_url'),
      ('public.job_seeker_profiles', 'cv_file_name')) c(t, col), (values ('anon'), ('authenticated')) r(who)
    where has_column_privilege(r.who, c.t, c.col, 'select')")
  [ "$open" = "0" ] || die "The lock is NOT on: $open column permissions are still open."
  [ "$(value "select has_column_privilege('authenticated', 'public.profiles', 'full_name', 'select')::int as v")" = "1" ] ||
    die "Names can't be read either. Run: scripts/privacy-step-2.sh rollback"
  ok "The lock is on: email, phone, birth date and CV path are closed; names still open."
}

case "${1:-}" in
  check) check ;;
  verify) verify ;;
  apply)
    [ -f "$MIGRATION" ] || die "Switch to the branch feat/privacy-step-2 first."
    check || confirm "The check says WAIT."
    "${SUPABASE[@]}" db push --linked --include-all --skip-vault --dry-run
    confirm "Only 20261228090000_private_contact_columns_locked.sql should be listed above."
    "${SUPABASE[@]}" db push --linked --include-all --yes --skip-vault
    verify
    echo "Now do the phone checks in RUNBOOK section 15, then merge the pull request."
    ;;
  rollback)
    confirm "This lets signed-in users read the private columns again."
    "${SUPABASE[@]}" db query --linked \
      "grant select on public.profiles, public.job_seeker_profiles to authenticated" >/dev/null
    ok "Rolled back. The app works as it did before the lock."
    ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
