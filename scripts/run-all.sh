#!/usr/bin/env bash
# Start transcription + web (run from repo root; keep terminal open)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# shellcheck source=lib/transcription-venv.sh
source "$ROOT/scripts/lib/transcription-venv.sh"

if [[ ! -f "$ROOT/apps/web/.env.local" ]]; then
  cp "$ROOT/apps/web/.env.local.example" "$ROOT/apps/web/.env.local"
  echo "Created apps/web/.env.local — set GEMINI_API_KEY for segments/summary."
fi

ensure_transcription_venv
PY="$(transcription_python)"

cd "$TRANSCRIPTION_DIR"
echo "Starting transcription on http://localhost:8001 ..."
"$PY" -m uvicorn main:app --host 0.0.0.0 --port 8001 &
TRANS_PID=$!

for _ in 1 2 3 4 5 6 7 8 9 10; do
  if curl -sf http://localhost:8001/health >/dev/null; then
    break
  fi
  sleep 1
done
if ! curl -sf http://localhost:8001/health >/dev/null; then
  echo "Transcription failed to start. Try: ./scripts/start-transcription.sh"
  kill "$TRANS_PID" 2>/dev/null || true
  exit 1
fi

cd "$ROOT/apps/web"
echo "Starting web on http://localhost:3000 ..."
npm run dev &
WEB_PID=$!

trap 'kill "$TRANS_PID" "$WEB_PID" 2>/dev/null' EXIT INT TERM
echo ""
echo "Open http://localhost:3000 (Ctrl+C stops both services)"
wait
