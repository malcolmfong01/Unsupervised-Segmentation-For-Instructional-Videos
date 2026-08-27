#!/usr/bin/env bash
# Start the transcription service (run from repo root)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/services/transcription"

if [[ ! -d .venv ]]; then
  echo "Creating Python venv..."
  python3 -m venv .venv
  .venv/bin/pip install -r requirements.txt
fi

source .venv/bin/activate
echo "Starting transcription on http://localhost:8001"
echo "Model: ${WHISPER_MODEL:-distil-large-v3}"
exec uvicorn main:app --host 0.0.0.0 --port 8001
