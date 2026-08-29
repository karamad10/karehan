#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if ! xcodebuild -version >/dev/null 2>&1; then
  for developer_dir in "/Applications/Xcode.app/Contents/Developer" "$HOME/Desktop/Xcode.app/Contents/Developer"; do
    if [[ -d "$developer_dir" ]]; then
      export DEVELOPER_DIR="${DEVELOPER_DIR:-$developer_dir}"
      break
    fi
  done
fi

xcodebuild -version >/dev/null

ensure_expo_macros_tool() {
  local host_arch tool_path tool_arch macro_dir package_swift built_tool

  host_arch="$(uname -m)"
  tool_path="$(find ../../node_modules/.pnpm -path "*/@expo/expo-modules-macros-plugin/apple/ExpoModulesMacros-tool" -print -quit 2>/dev/null || true)"
  if [[ -z "$tool_path" ]]; then
    return
  fi

  tool_arch="$(file "$tool_path")"
  if [[ "$tool_arch" == *"$host_arch"* ]]; then
    return
  fi

  macro_dir="$(dirname "$tool_path")"
  package_swift="$macro_dir/Package.swift"

  if ! grep -q 'path: "PodTests"' "$package_swift"; then
    perl -0pi -e 's/(\.testTarget\(\s*name: "ExpoModulesMacrosTests",\s*dependencies: \[[^\]]+\])/$1,\n      path: "PodTests"/s' "$package_swift"
  fi

  echo "Rebuilding ExpoModulesMacros-tool for $host_arch..."
  swift build -c release --package-path "$macro_dir"

  built_tool="$macro_dir/.build/$host_arch-apple-macosx/release/ExpoModulesMacros-tool"
  if [[ ! -f "$built_tool" ]]; then
    echo "Expected rebuilt macro tool at $built_tool, but it was not found." >&2
    exit 1
  fi

  cp "$built_tool" "$tool_path"
  strip "$tool_path"
}

open_simulator() {
  if ! open -a Simulator 2>/dev/null; then
    open "$DEVELOPER_DIR/Applications/Simulator.app"
  fi
}

booted_udid="$(xcrun simctl list devices booted | awk -F'[()]' '/Booted/ { print $2; exit }')"
if [[ -z "$booted_udid" ]]; then
  target_udid="$(xcrun simctl list devices available | awk -F'[()]' '/iPhone/ && /Shutdown/ { print $2; exit }')"
  if [[ -z "$target_udid" ]]; then
    echo "No available iPhone simulator found." >&2
    exit 1
  fi

  xcrun simctl boot "$target_udid"
  open_simulator
  xcrun simctl bootstatus "$target_udid" -b
else
  open_simulator
fi

ensure_expo_macros_tool

pnpm exec expo run:ios --device generic --output ./build --no-bundler

app_path="./build/Karehan.app"
bundle_id="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app_path/Info.plist")"

xcrun simctl install booted "$app_path"
xcrun simctl launch booted "$bundle_id"

echo
echo "Launched $bundle_id in the iOS Simulator."
echo "For live reload/dev server, run: pnpm --filter @talentsouq/mobile start"
