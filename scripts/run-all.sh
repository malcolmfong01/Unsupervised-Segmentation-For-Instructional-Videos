#!/usr/bin/env bash
# Start transcription + web (run from repo root; keep terminal open)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ ! -f "$ROOT/apps/web/.env.local" ]]; then
  cp "$ROOT/apps/web/.env.local.example" "$ROOT/apps/web/.env.local"
  echo "Created apps/web/.env.local — set GEMINI_API_KEY for segments/summary."
fi

cd "$ROOT/services/transcription"
source .venv/bin/activate
pip install -q -r requirements.txt requests 2>/dev/null || true

echo "Starting transcription on :8001..."
uvicorn main:app --host 0.0.0.0 --port 8001 &
TRANS_PID=$!

sleep 2
if ! curl -sf http://localhost:8001/health >/dev/null; then
  echo "Transcription failed to start. Check services/transcription/.venv"
  kill $TRANS_PID 2>/dev/null || true
  exit 1
fi

cd "$ROOT/apps/web"
echo "Starting web on http://localhost:3000 ..."
npm run dev &
WEB_PID=$!

trap 'kill $TRANS_PID $WEB_PID 2>/dev/null' EXIT INT TERM
wait
