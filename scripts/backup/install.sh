#!/usr/bin/env bash
# Schedule the nightly backup on this Mac (03:30 every night; if the Mac is
# asleep then, it runs when it wakes). Run again after changing the scripts.
#
#   scripts/backup/install.sh            install or update
#   scripts/backup/install.sh uninstall  stop the nightly backup (keeps backups)
#
# The scripts are copied out of the repo because macOS doesn't let background
# jobs read ~/Desktop.
set -euo pipefail

LABEL=com.talentsouq.backup
APP="$HOME/Library/Application Support/TalentSouqBackup"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DEST="${BACKUP_DIR:-$HOME/TalentSouqBackups}"
SRC="$(cd "$(dirname "$0")" && pwd)"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true

if [ "${1:-}" = "uninstall" ]; then
  rm -f "$PLIST"
  echo "Nightly backup stopped. Existing backups in $DEST are untouched."
  exit 0
fi

mkdir -p "$APP" "$DEST" "$HOME/Library/LaunchAgents"
chmod 700 "$DEST"
install -m 700 "$SRC/backup.sh" "$SRC/restore-check.sh" "$APP/"

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$APP/backup.sh</string></array>
  <key>StartCalendarInterval</key>
  <dict><key>Hour</key><integer>3</integer><key>Minute</key><integer>30</integer></dict>
  <key>StandardOutPath</key><string>$DEST/backup.log</string>
  <key>StandardErrorPath</key><string>$DEST/backup.log</string>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string></dict>
</dict>
</plist>
EOF
plutil -lint "$PLIST" >/dev/null
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Nightly backup scheduled for 03:30. Log: $DEST/backup.log"
echo "Run one now: launchctl kickstart gui/$(id -u)/$LABEL"
