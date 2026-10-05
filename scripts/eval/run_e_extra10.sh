#!/usr/bin/env bash
# Run from Terminal.app (not Cursor). Pipeline E on extra_10.txt.
# New videos need Whisper — do not pass --skip-transcribe.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
LIST="${1:-data/htm_align/splits/extra_10.txt}"

if ! curl -sf http://localhost:8001/health >/dev/null; then
  echo "Starting Whisper on :8001"
  npm run dev:transcription >>results/htm_align/whisper_dev.log 2>&1 &
  for _ in $(seq 1 30); do
    curl -sf http://localhost:8001/health >/dev/null && break
    sleep 1
  done
fi

if ! curl -sf http://localhost:3000/api/status >/dev/null; then
  echo "Starting Next.js on :3000"
  npm run dev:web >>results/htm_align/next_dev.log 2>&1 &
fi

echo "Waiting for http://localhost:3000/api/status ..."
for i in $(seq 1 90); do
  body="$(curl -sf http://localhost:3000/api/status 2>/dev/null || true)"
  if echo "$body" | python3 -c 'import json,sys
raw=sys.stdin.read()
d=json.loads(raw) if raw.strip() else {}
raise SystemExit(0 if d.get("success") and (d.get("data") or {}).get("ready") else 1)'; then
    echo "Services ready. Extra-10 list: $LIST"
    exec python3 -u scripts/eval/batch_segment.py \
      --mode full-refined \
      --video-list "$LIST" \
      --skip-existing \
      --max-source-mb 120 \
      --max-429-retries 3 \
      --inter-video-delay 20 \
      --segment-timeout 900
  fi
  sleep 1
done

echo "Next.js did not become ready. Last log:" >&2
tail -40 results/htm_align/next_dev.log >&2
exit 1
