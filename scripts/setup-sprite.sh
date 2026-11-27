#!/usr/bin/env bash
# JagaAa — run INSIDE the Sprite (after `sprite console -s jagaaa`).
# Clones / updates the repo, sanity-checks the code, and registers the
# web server as a Sprite service on port 8080 so the Sprite URL wakes it.
set -euo pipefail
REPO_DIR="${1:-/home/sprite/jagaaa}"
if [ -d "$REPO_DIR/.git" ]; then
  git -C "$REPO_DIR" pull --ff-only
else
  git clone https://github.com/fandy7/jagaaa.git "$REPO_DIR"
fi
cd "$REPO_DIR"
node --version
npm run check
# Register as a service: auto-starts on HTTP requests, restarts on crash,
# survives hibernation. Re-run to update the command after edits.
sprite-env services create jagaaa --cmd node --args server.mjs --http-port 8080 || \
  sprite-env services update jagaaa --cmd node --args server.mjs --http-port 8080
echo "Service registered. Open the Sprite URL and check /health and /connected."
