#!/usr/bin/env bash
set -euo pipefail

EXPECTED_PACKAGE="${EXPECTED_PACKAGE:-com.karehan.app}"
EXPECTED_SHA1="${EXPECTED_SHA1:-5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6}"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_JSON="$ROOT_DIR/app.json"
BUILD_GRADLE="$ROOT_DIR/android/app/build.gradle"
SIGNING_PLUGIN="./plugins/with-android-release-signing-fix.js"

APP_PACKAGE="$(node -e "console.log(require('$APP_JSON').expo.android.package)")"
HAS_SIGNING_PLUGIN="$(node -e "const plugins=require('$APP_JSON').expo.plugins || []; console.log(plugins.some((p)=>Array.isArray(p) ? p[0] === '$SIGNING_PLUGIN' : p === '$SIGNING_PLUGIN') ? 'yes' : 'no')")"
GRADLE_APP_ID="$(node -e "const fs=require('fs'); const s=fs.readFileSync('$BUILD_GRADLE','utf8'); const m=s.match(/applicationId\\s+['\\\"]([^'\\\"]+)['\\\"]/); console.log(m ? m[1] : '')")"
RELEASE_USES_DEBUG_SIGNING="$(node -e "const fs=require('fs'); const s=fs.readFileSync('$BUILD_GRADLE','utf8'); const release=s.match(/release\\s*\\{[\\s\\S]*?\\n\\s*\\}/); console.log(release && /signingConfig\\s+signingConfigs\\.debug/.test(release[0]) ? 'yes' : 'no')")"
IMPORTS_EAS_BUILD_GRADLE="$(node -e "const fs=require('fs'); const s=fs.readFileSync('$BUILD_GRADLE','utf8'); console.log(s.includes('eas-build.gradle') ? 'yes' : 'no')")"

echo "Pre-build Android release check"
echo
echo "Expected Play Console package: $EXPECTED_PACKAGE"
echo "Expected Play Console SHA1:    $EXPECTED_SHA1"
echo
echo "Local package config:"
echo "  app.json android.package:          $APP_PACKAGE"
echo "  signing config plugin present:     $HAS_SIGNING_PLUGIN"
echo "  android/app/build.gradle app id:   $GRADLE_APP_ID"
echo "  release uses debug signing:        $RELEASE_USES_DEBUG_SIGNING"
echo "  imports eas-build.gradle:          $IMPORTS_EAS_BUILD_GRADLE"
echo

failed=0

if [ "$APP_PACKAGE" != "$EXPECTED_PACKAGE" ]; then
  echo "FAIL: app.json android.package does not match Play Console package." >&2
  failed=1
fi

if [ "$HAS_SIGNING_PLUGIN" != "yes" ]; then
  echo "FAIL: app.json is missing $SIGNING_PLUGIN." >&2
  echo "      EAS prebuild can regenerate release builds with debug signing without it." >&2
  failed=1
fi

if [ "$GRADLE_APP_ID" != "$EXPECTED_PACKAGE" ]; then
  echo "FAIL: native Gradle applicationId does not match Play Console package." >&2
  failed=1
fi

if [ "$RELEASE_USES_DEBUG_SIGNING" = "yes" ]; then
  echo "FAIL: Gradle release build is hardcoded to use signingConfigs.debug." >&2
  echo "      This bypasses EAS release credentials and produces Play-rejected AABs." >&2
  failed=1
fi

if [ "$IMPORTS_EAS_BUILD_GRADLE" != "yes" ]; then
  echo "FAIL: Gradle does not import eas-build.gradle." >&2
  echo "      EAS can select the right keystore but Gradle will not apply it." >&2
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  exit 1
fi

cat <<EOF
PASS: local Android package config is release-safe.

STOP BEFORE BUILD:
Open EAS credentials and confirm the DEFAULT keystore for package:

  $EXPECTED_PACKAGE

has SHA1:

  $EXPECTED_SHA1

Command:

  pnpm dlx eas-cli credentials -p android

Path:

  Keystore: Manage everything needed to build your project

Only start a paid build if the DEFAULT build credentials for $EXPECTED_PACKAGE show $EXPECTED_SHA1.
If the default keystore shows CB:09..., EF:C2..., or D2:70..., do not build.
EOF
