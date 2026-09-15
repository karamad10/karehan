#!/usr/bin/env bash
# TalentSouq production release:
#   1. verify the linked Supabase and EAS projects
#   2. apply pending production migrations (never seed data)
#   3. verify migration state and database advisors
#   4. queue iOS + Android store builds with automatic submission
set -euo pipefail

cd "$(dirname "$0")/.."
PROJECT_ROOT="$(pwd)"

EXPECTED_SUPABASE_REF="mosozzwqubqrbarrpijn"
EXPECTED_EAS_PROJECT_ID="ba84af4d-35a9-4804-b698-1b7c4d4dee7a"
EXPECTED_APP_IDENTIFIER="com.karehan.app"
EXPECTED_ASC_APP_ID="6778230487"
EXPECTED_APPLE_TEAM_ID="H6Y78Q6XSV"
SUPABASE_CLI=(pnpm dlx supabase@2.116.0)
EAS_CLI=(pnpm dlx eas-cli@23.1.0)
DEPLOY_DRY_RUN="${DEPLOY_DRY_RUN:-0}"

say() { printf "\n\033[1;36m▶ %s\033[0m\n" "$1"; }
ok() { printf "\033[1;32m✓ %s\033[0m\n" "$1"; }
warn() { printf "\033[1;33m! %s\033[0m\n" "$1" >&2; }
die() { printf "\n\033[1;31m✗ %s\033[0m\n" "$1" >&2; exit 1; }

command -v pnpm >/dev/null 2>&1 || die "pnpm not found. Enable it with: corepack enable"
command -v node >/dev/null 2>&1 || die "Node.js not found."

LINK_FILE="$PROJECT_ROOT/supabase/.temp/project-ref"
[ -f "$LINK_FILE" ] || die "Supabase is not linked. Run: pnpm dlx supabase@2.116.0 link --project-ref $EXPECTED_SUPABASE_REF"
LINKED_REF="$(tr -d '[:space:]' < "$LINK_FILE")"
[ "$LINKED_REF" = "$EXPECTED_SUPABASE_REF" ] || die "Refusing deploy: Supabase is linked to '$LINKED_REF', expected '$EXPECTED_SUPABASE_REF'."

if [ -n "$(git status --porcelain)" ]; then
  warn "The worktree has uncommitted changes. EAS will build the current workspace contents."
fi

say "Verifying the TalentSouq production targets"
"${SUPABASE_CLI[@]}" projects list --output json | node -e '
  let input = "";
  process.stdin.on("data", chunk => input += chunk);
  process.stdin.on("end", () => {
    const projects = JSON.parse(input);
    const project = projects.find(item => item.id === process.argv[1]);
    if (!project) throw new Error("Expected Supabase project is unavailable to this account.");
    if (project.name !== "TalentSouq" || project.status !== "ACTIVE_HEALTHY") {
      throw new Error(`Unexpected Supabase target/state: ${project.name} (${project.status}).`);
    }
  });
' "$EXPECTED_SUPABASE_REF"

(cd "$PROJECT_ROOT/apps/mobile" && "${EAS_CLI[@]}" whoami --non-interactive >/dev/null)

validate_eas_config() {
  local platform="$1"
  (cd "$PROJECT_ROOT/apps/mobile" && "${EAS_CLI[@]}" config --platform "$platform" --profile production --json 2>/dev/null) | node -e '
    let input = "";
    process.stdin.on("data", chunk => input += chunk);
    process.stdin.on("end", () => {
      const config = JSON.parse(input);
      const app = config.appConfig;
      const platform = process.argv[1];
      const expectedProject = process.argv[2];
      const expectedIdentifier = process.argv[3];
      const identifier = platform === "ios" ? app.ios?.bundleIdentifier : app.android?.package;
      if (app.extra?.eas?.projectId !== expectedProject || identifier !== expectedIdentifier) {
        throw new Error(`Refusing deploy: unexpected ${platform} EAS project or app identifier.`);
      }
      if (config.buildProfile?.distribution !== "store" || config.buildProfile?.channel !== "production") {
        throw new Error(`Refusing deploy: ${platform} is not a production store build profile.`);
      }
    });
  ' "$platform" "$EXPECTED_EAS_PROJECT_ID" "$EXPECTED_APP_IDENTIFIER"
}

validate_eas_config ios
validate_eas_config android
node -e '
  const config = require(process.argv[1]);
  const submit = config.submit?.production;
  if (
    submit?.ios?.ascAppId !== process.argv[2] ||
    submit?.ios?.appleTeamId !== process.argv[3] ||
    submit?.android?.track !== "internal" ||
    submit?.android?.serviceAccountKeyPath !== "./google-play-service-account.json"
  ) {
    throw new Error("Refusing deploy: unexpected production store submission configuration.");
  }
' "$PROJECT_ROOT/apps/mobile/eas.json" "$EXPECTED_ASC_APP_ID" "$EXPECTED_APPLE_TEAM_ID"
[ -f "$PROJECT_ROOT/apps/mobile/google-play-service-account.json" ] || die "Android Play service account file is missing."
ok "Production targets verified."

say "Checking production database advisors"
"${SUPABASE_CLI[@]}" db advisors --linked --type all --level error --fail-on error

# Compares the remote migration history against the local migration files and
# reports the two cases separately, because they mean opposite things:
#
#   remote-only  a version is recorded on the remote but has no file here. The
#                deploy CANNOT proceed: the repo no longer describes production,
#                so a fresh environment built from it would come out wrong. This
#                is what `db push` reports as the opaque "Remote migration
#                versions not found in local migrations directory".
#   local-only   ordinary pending migrations, about to be applied. Not drift.
#
# The old check ran `db push --dry-run` and, on any failure, printed one generic
# paragraph that never named a version — leaving whoever hit it to re-run the
# CLI by hand to find out which migration was even involved.
say "Checking migration history against production"
MIGRATION_REPORT="$("${SUPABASE_CLI[@]}" migration list --linked 2>/dev/null | node -e '
  let raw = "";
  process.stdin.on("data", chunk => raw += chunk);
  process.stdin.on("end", () => {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end === -1) {
      console.log("UNREADABLE");
      return;
    }
    const rows = JSON.parse(raw.slice(start, end + 1)).migrations ?? [];
    const remoteOnly = rows.filter(r => !r.local && r.remote).map(r => r.remote);
    const localOnly = rows.filter(r => r.local && !r.remote).map(r => r.local);
    console.log(`${remoteOnly.join(",")}|${localOnly.join(",")}`);
  });
')"

if [ "$MIGRATION_REPORT" = "UNREADABLE" ] || [ -z "$MIGRATION_REPORT" ]; then
  die "Could not read the migration history from production. Check your connection and Supabase login, then retry."
fi

REMOTE_ONLY="${MIGRATION_REPORT%%|*}"
LOCAL_ONLY="${MIGRATION_REPORT##*|}"

if [ -n "$REMOTE_ONLY" ]; then
  printf "\n\033[1;31m✗ Migration drift: production has %s no local file explains.\033[0m\n" \
    "$(printf '%s' "$REMOTE_ONLY" | tr ',' ' ' | wc -w | tr -d ' ') version(s)" >&2
  printf "\n  Missing locally: %s\n" "$(printf '%s' "$REMOTE_ONLY" | tr ',' ' ')" >&2
  cat >&2 <<DRIFT

  This means the repo no longer describes production: a database rebuilt from
  these migrations would NOT match what is live. Deploying now would ship a
  schema nobody can reproduce, so this is a hard stop.

  It is almost always one of:
    · a schema edit made directly in Supabase Studio
    · a 'supabase db pull' whose generated file was never committed
    · a 'db push' from a branch that was never merged

  To fix, pick ONE:

  A. The change belongs in the repo (usual case). Recover its SQL and commit it
     under the SAME version number, so history lines up and a fresh rebuild
     reproduces production:

       pnpm dlx supabase@2.116.0 db query --linked \\
         "select array_to_string(statements, E';\\n\\n') from supabase_migrations.schema_migrations where version = '<version>';"

     Save it as supabase/migrations/<version>_<name>.sql, READ IT, and check it
     replays from scratch (pnpm dlx supabase@2.116.0 db reset --local).
     Production already records the version, so it is never re-applied there.

  B. The change was a mistake and is not in production's schema. Drop the stray
     history row:

       pnpm dlx supabase@2.116.0 migration repair --status reverted <version>

     Only do this if you have confirmed the objects it names really are absent.

  See SHORT-COMMANDS.md → "Fixing production migration drift".
DRIFT
  exit 1
fi

if [ -n "$LOCAL_ONLY" ]; then
  ok "Pending migrations to apply: $(printf '%s' "$LOCAL_ONLY" | tr ',' ' ')"
else
  ok "Migration history matches production."
fi

say "Previewing pending production SQL"
if ! "${SUPABASE_CLI[@]}" db push --linked --dry-run --include-all --yes --skip-vault; then
  die "The migration dry run failed even though the history lines up (see error above). The pending SQL itself is likely invalid — fix it locally and verify with 'pnpm dlx supabase@2.116.0 db reset --local' before retrying."
fi

if [ "$DEPLOY_DRY_RUN" = "1" ]; then
  ok "Dry run complete. No SQL was applied and no builds were started."
  exit 0
fi

say "Applying pending production migrations (seed data disabled)"
"${SUPABASE_CLI[@]}" db push --linked --include-all --yes --skip-vault

say "Verifying production database"
"${SUPABASE_CLI[@]}" db push --linked --dry-run --include-all --yes --skip-vault
"${SUPABASE_CLI[@]}" db advisors --linked --type all --level error --fail-on error
"${SUPABASE_CLI[@]}" db query --linked "select current_database() as database_name, current_timestamp as verified_at;"
ok "Production database is up to date."

DEPLOY_MESSAGE="${DEPLOY_MESSAGE:-Production deploy $(git rev-parse --short HEAD)}"
say "Queuing iOS and Android store builds with auto-submit"
(cd "$PROJECT_ROOT/apps/mobile" && "${EAS_CLI[@]}" build \
  --platform all \
  --profile production \
  --auto-submit \
  --non-interactive \
  --no-wait \
  --message "$DEPLOY_MESSAGE")

ok "Builds queued. EAS will submit successful builds using the production submission profile."
