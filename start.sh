#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"

# Keep command-level timings visible in the worker startup log.
timed() { /usr/bin/time -p "$@"; }

timed test -d "$PROJECT_DIR/public"
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  timed npm install --no-audit --no-fund
  if node -e "process.exit(require('./package.json').scripts?.build ? 0 : 1)"; then
    timed npm run build
  fi
fi

# This project is dependency-free static HTML/JS. Copy its source into a
# project-local deployment directory; package projects may instead build dist.
if [[ ! -f "$DIST_DIR/index.html" || ! -f "$PROJECT_DIR/package.json" ]]; then
  timed mkdir -p "$DIST_DIR"
  timed cp -a "$PROJECT_DIR/public/." "$DIST_DIR/"
fi
timed test -f "$DIST_DIR/index.html"
timed mkdir -p /home/runner/work/_temp/omgithub-web
timed node -e 'const fs=require("node:fs"); fs.writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({project:process.argv[1],directory:process.argv[2]}))' "$PROJECT_DIR" "$DIST_DIR"

export PORT
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$DIST_DIR"
