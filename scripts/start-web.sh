#!/usr/bin/env bash
# Start the Next.js web app (run from repo root)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/apps/web"

if [[ ! -f .env.local ]]; then
  echo "Missing apps/web/.env.local — run:"
  echo "  cp apps/web/.env.local.example apps/web/.env.local"
  echo "Then add your GEMINI_API_KEY."
  exit 1
fi

if [[ ! -d node_modules ]]; then
  echo "Installing npm dependencies..."
  npm install
fi

echo "Starting web app on http://localhost:3000"
exec npm run dev
