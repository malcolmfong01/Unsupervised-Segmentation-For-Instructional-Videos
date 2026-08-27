#!/usr/bin/env bash
# One-time setup from repo root
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Checking FFmpeg..."
command -v ffmpeg >/dev/null || { echo "Install FFmpeg first: brew install ffmpeg"; exit 1; }

echo "==> Python transcription service..."
cd services/transcription
if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi
source .venv/bin/activate
pip install -q -r requirements.txt
deactivate
cd "$ROOT"

echo "==> Next.js app..."
cd apps/web
npm install
if [[ ! -f .env.local ]]; then
  cp .env.local.example .env.local
  echo "Created apps/web/.env.local — add your GEMINI_API_KEY before using segments/summary."
fi
cd "$ROOT"

echo ""
echo "Setup done. Run: ./scripts/run-all.sh"
