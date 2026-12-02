#!/usr/bin/env bash
# Show emulator + ADB status.
set -euo pipefail
cd "$(dirname "$0")/.."
podman ps --filter name=android-emulator --format '{{.Names}} {{.Status}} {{.Ports}}'
adb devices
adb -s 127.0.0.1:5555 shell getprop sys.boot_completed 2>/dev/null || echo "emulator not reachable via ADB"
