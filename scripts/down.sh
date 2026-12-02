#!/usr/bin/env bash
# Stop everything.
set -euo pipefail
cd "$(dirname "$0")/.."
podman compose down
echo "Stopped."
