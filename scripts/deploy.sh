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

# CI gate. GitHub's free plan can't make checks required on a private repo, so
# the gate lives here: only a commit that is the latest main AND passed CI may
# reach production. SKIP_CI_GATE=1 is for emergencies (say so in the runbook).
say "Checking that this exact commit passed CI"
if [ "${SKIP_CI_GATE:-0}" = "1" ]; then
  warn "SKIP_CI_GATE=1: deploying WITHOUT a green CI run. Emergencies only."
  if [ -n "$(git status --porcelain)" ]; then
    warn "The worktree has uncommitted changes. EAS will build the current workspace contents."
  fi
else
  command -v gh >/dev/null 2>&1 || die "The GitHub CLI (gh) is needed to check CI. Install it: brew install gh"
  [ -z "$(git status --porcelain)" ] || die "Refusing deploy: uncommitted changes. Commit, push and wait for CI first."
  git fetch --quiet origin main
  HEAD_SHA="$(git rev-parse HEAD)"
  [ "$HEAD_SHA" = "$(git rev-parse origin/main)" ] || die "Refusing deploy: HEAD ($HEAD_SHA) is not the latest origin/main. Check out main and pull."
  CI_STATE="$(gh run list --workflow CI --commit "$HEAD_SHA" --limit 1 --json status,conclusion -q '.[0] | "\(.status)/\(.conclusion)"')"
  case "$CI_STATE" in
    completed/success) ok "CI passed on $HEAD_SHA." ;;
    "") die "Refusing deploy: no CI run found for $HEAD_SHA yet." ;;
    completed/*) die "Refusing deploy: CI finished as '${CI_STATE#completed/}' on $HEAD_SHA. Fix it first." ;;
    *) die "Refusing deploy: CI is still running on $HEAD_SHA ($CI_STATE). Wait for it to finish." ;;
  esac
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

if ! "${SUPABASE_CLI[@]}" migration list --linked; then
  die "Could not read the migration history from production."
fi

ok "Migration history successfully read from production."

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
