#!/usr/bin/env bash
# Build the automation image only (the emulator image is pulled, not built).
set -euo pipefail
cd "$(dirname "$0")/.."
podman build -f Containerfile -t game-automation:latest .
echo "Built game-automation:latest"
