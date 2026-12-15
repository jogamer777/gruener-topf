#!/usr/bin/env bash
# Startet den App-Dev-Server mit Mock-API (ohne Hardware). Aufruf: ./scripts/dev.sh [vite-Optionen]
set -euo pipefail
cd "$(dirname "$0")/../app"

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  npm ci
fi

exec npx vite --config vite.mock.config.ts "$@"
