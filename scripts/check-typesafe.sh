#!/usr/bin/env bash
# Smoke test the TypeSafe JEV key: one tiny Noul call, no game.
# Prints only the answer + token usage. Never prints the key.
# Requires the Podman secret: podman secret create typesafe_api_key <file>
set -euo pipefail
cd "$(dirname "$0")/.."
podman compose run --rm automation npm run check-typesafe
