#!/usr/bin/env bash
# Publish this scaffold to GitHub. RUN THIS ONLY WHEN DEREK SAYS SO.
# It does NOT run by itself and this script has never been executed here.
# Usage: ./scripts/publish.sh https://github.com/<owner>/<repo>.git [branch]
#   1. Creates the local git repo (if needed) and an initial commit.
#   2. Adds the remote and pushes the branch.
# Before running: check `git status` shows no .env, no data/, no key file.
# The .gitignore blocks .env, but check anyway — a pushed key cannot be
# un-pushed; it must be rotated at console.typesafe.ai/keys.
set -euo pipefail
REMOTE="${1:-}"
BRANCH="${2:-main}"
if [ -z "$REMOTE" ]; then
  echo "Usage: $0 https://github.com/<owner>/<repo>.git [branch]" >&2
  exit 1
fi
cd "$(dirname "$0")/.."

if grep -R --include="*.env" -E "TYPESAFE_API_KEY=.+" .env 2>/dev/null | grep -v "TYPESAFE_API_KEY=$" ; then
  echo "ERROR: .env appears to contain a real key. Refusing to publish." >&2
  exit 1
fi
if git status --porcelain | grep -q "^\?\? .env$"; then
  echo "ERROR: .env is untracked and not ignored. Refusing to publish." >&2
  exit 1
fi

git init -b "$BRANCH" 2>/dev/null || true
git add -A
git commit -m "Initial scaffold: Podman Android emulator + TypeSafe JEV game automation" || echo "(nothing new to commit)"
git remote add origin "$REMOTE" 2>/dev/null || git remote set-url origin "$REMOTE"
git push -u origin "$BRANCH"
echo "Pushed to $REMOTE ($BRANCH)."
