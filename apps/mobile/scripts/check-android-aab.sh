#!/usr/bin/env bash
set -euo pipefail

EXPECTED_PACKAGE="${EXPECTED_PACKAGE:-com.karehan.app}"
EXPECTED_SHA1="${EXPECTED_SHA1:-5D:2E:49:7D:BF:57:C2:11:E5:A6:1B:97:F5:C1:1D:86:D3:EF:8E:C6}"

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 path/to/application.aab" >&2
  echo "Expected package: $EXPECTED_PACKAGE" >&2
  echo "Expected SHA1:    $EXPECTED_SHA1" >&2
  exit 2
fi

AAB="$1"
if [ ! -f "$AAB" ]; then
  echo "AAB not found: $AAB" >&2
  exit 2
fi

KEYTOOL_BIN="${KEYTOOL_BIN:-keytool}"
if ! "$KEYTOOL_BIN" -help >/dev/null 2>&1; then
  if [ -x /usr/local/opt/openjdk/bin/keytool ]; then
    KEYTOOL_BIN=/usr/local/opt/openjdk/bin/keytool
  elif [ -x /opt/homebrew/opt/openjdk/bin/keytool ]; then
    KEYTOOL_BIN=/opt/homebrew/opt/openjdk/bin/keytool
  fi
fi

ACTUAL_SHA1="$("$KEYTOOL_BIN" -printcert -jarfile "$AAB" 2>/dev/null | awk '/SHA1:/ { print $2; exit }')"
PACKAGE_MATCHES="$(LC_ALL=C unzip -p "$AAB" base/manifest/AndroidManifest.xml 2>/dev/null | strings | grep -Eo 'com\.[[:alnum:]_.-]+\.app' | sort -u | tr '\n' ' ')"

echo "AAB:      $AAB"
echo "Package:  $PACKAGE_MATCHES"
echo "SHA1:     $ACTUAL_SHA1"
echo
echo "Expected package: $EXPECTED_PACKAGE"
echo "Expected SHA1:    $EXPECTED_SHA1"

if ! printf '%s\n' "$PACKAGE_MATCHES" | grep -Eq "(^| )${EXPECTED_PACKAGE//./\\.}( |$)"; then
  echo "FAIL: package name does not match Play Console target." >&2
  exit 1
fi

if [ "$ACTUAL_SHA1" != "$EXPECTED_SHA1" ]; then
  echo "FAIL: signing certificate SHA1 does not match Play Console target." >&2
  exit 1
fi

echo "PASS: AAB package and signing key match the expected Play Console target."
