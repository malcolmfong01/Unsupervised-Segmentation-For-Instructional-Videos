#!/usr/bin/env bash
# Start the transcription service only (run from repo root)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# shellcheck source=lib/transcription-venv.sh
source "$ROOT/scripts/lib/transcription-venv.sh"

ensure_transcription_venv
PY="$(transcription_python)"

cd "$TRANSCRIPTION_DIR"
echo "Starting transcription on http://localhost:8001"
echo "Model: ${WHISPER_MODEL:-distil-large-v3}"
exec "$PY" -m uvicorn main:app --host 0.0.0.0 --port 8001
