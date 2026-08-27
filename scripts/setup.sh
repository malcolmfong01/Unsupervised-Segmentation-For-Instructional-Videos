#!/usr/bin/env bash
# One-time setup from repo root
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# shellcheck source=lib/transcription-venv.sh
source "$ROOT/scripts/lib/transcription-venv.sh"

echo "==> Checking FFmpeg..."
command -v ffmpeg >/dev/null || { echo "Install FFmpeg first: brew install ffmpeg"; exit 1; }

ensure_transcription_venv

echo "==> Next.js app..."
cd "$ROOT/apps/web"
npm install
if [[ ! -f .env.local ]]; then
  cp .env.local.example .env.local
  echo "Created apps/web/.env.local — add your GEMINI_API_KEY before using segments/summary."
fi

echo ""
echo "Setup done."
echo "  1. Edit apps/web/.env.local and set GEMINI_API_KEY"
echo "  2. Run: ./scripts/run-all.sh"
echo "     Or: npm run start"
