#!/usr/bin/env bash
# Publish the direct-download Android APK (website /android page).
#
#   1. cd apps/mobile && npx eas-cli build --platform android --profile apk
#   2. scripts/publish-apk.sh            # latest finished "apk" build
#      scripts/publish-apk.sh <build-id> # or a specific one
#   3. Set the four printed values in Vercel → talent-souq-ui → Environment
#      Variables (Production) and redeploy.
#
# Uploads to the public "downloads" bucket (migration 20261022090000) under a
# versioned name, so an older link keeps working until the website points at
# the new one. Needs the Supabase CLI logged in and linked (as for db push).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT_REF="mosozzwqubqrbarrpijn"
cd "$ROOT/apps/mobile"

if [[ $# -ge 1 ]]; then
  BUILD_JSON="$(npx eas-cli build:view "$1" --json 2>/dev/null)"
else
  BUILD_JSON="$(npx eas-cli build:list --platform android --build-profile apk --status finished \
    --limit 1 --json --non-interactive 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(JSON.parse(s)[0]??null)))')"
fi

read -r URL VERSION CODE < <(node -e '
  const b = JSON.parse(process.argv[1]);
  if (!b || !b.artifacts?.applicationArchiveUrl) { console.error("No finished APK build found."); process.exit(1); }
  if (!b.artifacts.applicationArchiveUrl.endsWith(".apk")) { console.error("That build is not an APK."); process.exit(1); }
  console.log(b.artifacts.applicationArchiveUrl, b.appVersion, b.appBuildVersion);
' "$BUILD_JSON")

NAME="TalentSouq-${VERSION}-${CODE}.apk"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "Downloading build ${VERSION} (${CODE})…"
curl -fsSL -o "$TMP/$NAME" "$URL"

SHA="$(shasum -a 256 "$TMP/$NAME" | cut -d' ' -f1)"
BYTES="$(stat -f%z "$TMP/$NAME" 2>/dev/null || stat -c%s "$TMP/$NAME")"
MB="$(node -e "console.log(Math.round($BYTES / 1048576))")"

cd "$ROOT"
echo "Uploading ${NAME} (${MB} MB)…"
npx supabase@2 storage cp "$TMP/$NAME" "ss:///downloads/$NAME" \
  --experimental --linked \
  --content-type application/vnd.android.package-archive \
  --cache-control "max-age=31536000"

cat <<EOF

Done. Vercel → talent-souq-ui → Settings → Environment Variables (Production), then redeploy:

NEXT_PUBLIC_ANDROID_APK_URL=https://${PROJECT_REF}.supabase.co/storage/v1/object/public/downloads/${NAME}?download=TalentSouq.apk
NEXT_PUBLIC_ANDROID_APK_SIZE_MB=${MB}
NEXT_PUBLIC_ANDROID_APK_VERSION=${VERSION} (${CODE})
NEXT_PUBLIC_ANDROID_APK_SHA256=${SHA}
EOF
