#!/usr/bin/env bash
# Finish pipeline E unattended. Safe to close the terminal.
# Plug the laptop in; keep the lid open (or disable sleep on AC power).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

LOG="${LOG:-$ROOT/results/htm_align/pipeline_e_overnight.log}"
PID_FILE="${PID_FILE:-$ROOT/results/htm_align/pipeline_e_overnight.pid}"
BASE_URL="${BASE_URL:-http://localhost:3000}"
TRANSCRIPTION_URL="${TRANSCRIPTION_URL:-http://localhost:8001}"
PYTHON="${PYTHON:-python3}"
export PYTHONUNBUFFERED=1

mkdir -p "$ROOT/results/htm_align"

if [[ "${1:-}" != "--foreground" ]]; then
  WRAP=(nohup)
  if caffeinate -is true >/dev/null 2>&1; then
    WRAP=(nohup caffeinate -is)
  else
    echo "WARN caffeinate could not take a sleep assertion; plug in and disable sleep manually."
  fi
  "${WRAP[@]}" "$0" --foreground >>"$LOG" 2>&1 &
  echo $! >"$PID_FILE"
  disown $! 2>/dev/null || true
  echo "Pipeline E running in background (pid $(cat "$PID_FILE"))."
  echo "Log: $LOG"
  echo "Plug in. Keep the lid open (or: System Settings → Energy → prevent sleep on power adapter)."
  echo "Watch: tail -f \"$LOG\""
  echo "Stop:  kill \$(cat \"$PID_FILE\")"
  exit 0
fi

echo "=== Pipeline E overnight started $(date) ==="
echo "Repo: $ROOT"

STARTED_WEB=0
STARTED_TRANS=0
WEB_PID=""
TRANS_PID=""

cleanup() {
  if [[ "$STARTED_TRANS" == "1" && -n "$TRANS_PID" ]]; then
    kill "$TRANS_PID" 2>/dev/null || true
  fi
  if [[ "$STARTED_WEB" == "1" && -n "$WEB_PID" ]]; then
    kill "$WEB_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

if ! curl -sf "${TRANSCRIPTION_URL}/health" >/dev/null; then
  echo "Starting transcription on $TRANSCRIPTION_URL"
  npm run dev:transcription >/dev/null 2>&1 &
  TRANS_PID=$!
  STARTED_TRANS=1
  for _ in $(seq 1 30); do
    curl -sf "${TRANSCRIPTION_URL}/health" >/dev/null && break
    sleep 1
  done
fi

if ! curl -sf "${BASE_URL}/api/status" >/dev/null; then
  echo "Starting web on $BASE_URL"
  npm run dev:web >/dev/null 2>&1 &
  WEB_PID=$!
  STARTED_WEB=1
  for _ in $(seq 1 60); do
    curl -sf "${BASE_URL}/api/status" >/dev/null && break
    sleep 1
  done
fi

set +e
"$PYTHON" scripts/eval/batch_segment.py \
  --mode full-refined \
  --video-list data/htm_align/splits/sample_40.txt \
  --skip-transcribe \
  --unattended \
  --base-url "$BASE_URL" \
  --transcription-url "$TRANSCRIPTION_URL" \
  --inter-video-delay 45 \
  --quota-wait-sec 3600 \
  --max-quota-waits 36 \
  --segment-timeout 900 &
PY_PID=$!
echo "HEARTBEAT $(date) batch pid $PY_PID started"
while kill -0 "$PY_PID" 2>/dev/null; do
  sleep 60
  if kill -0 "$PY_PID" 2>/dev/null; then
    echo "HEARTBEAT $(date) batch pid $PY_PID still running"
  fi
done
wait "$PY_PID"
BATCH_STATUS=$?
set -e

echo "=== Scoring $(date) (batch exit $BATCH_STATUS) ==="
"$PYTHON" scripts/eval/evaluate_segments.py \
  --video-list data/htm_align/splits/sample_40.txt \
  --predictions results/htm_align/predictions_refined \
  --output results/htm_align/eval_e_n40
"$PYTHON" scripts/eval/evaluate_segments.py \
  --video-list data/htm_align/splits/n30.txt \
  --predictions results/htm_align/predictions_refined \
  --output results/htm_align/eval_e_n30

echo "=== Pipeline E overnight finished $(date) ==="
exit "$BATCH_STATUS"
