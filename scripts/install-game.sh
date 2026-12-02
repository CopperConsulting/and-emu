#!/usr/bin/env bash
# Install a game APK you already own, or print the Play Store reminder.
# Usage: ./scripts/install-game.sh /path/to/game.apk
# PREFERRED: install from Google Play inside the emulator (open Play at
# http://localhost:6080). Only use this script with an APK from Play or a
# developer you trust. Never install a modified APK from a random site.
set -euo pipefail
APK="${1:-}"
if [ -z "$APK" ]; then
  echo "Usage: $0 /path/to/game.apk"
  echo "Preferred: install the game from Google Play inside the emulator."
  exit 1
fi
adb -s 127.0.0.1:5555 install "$APK"
