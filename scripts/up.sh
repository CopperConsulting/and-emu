#!/usr/bin/env bash
# Start the emulator, wait for boot, connect ADB.
# Usage: ./scripts/up.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -e /dev/kvm ]; then
  echo "ERROR: /dev/kvm not found. Enable virtualization in BIOS/UEFI" >&2
  echo "and check 'grep -E vmx|svm /proc/cpuinfo' before proceeding." >&2
  exit 1
fi

podman compose up -d emulator
echo "Waiting for emulator boot (this can take 1-3 minutes)..."
for i in $(seq 1 60); do
  if podman exec android-emulator adb shell getprop sys.boot_completed 2>/dev/null | grep -q 1; then
    echo "Emulator booted."
    break
  fi
  sleep 5
done

adb connect 127.0.0.1:5555 || true
adb devices
echo "Screen: http://localhost:6080"
