#!/usr/bin/env bash
# Run all 5 ablation modes sequentially on pilot_10 videos.
# Designed to run unattended; logs to results/htm_align/ablation_run.log
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_ROOT"

BASE_URL="${BASE_URL:-http://localhost:3001}"
TRANSCRIPTION_URL="${TRANSCRIPTION_URL:-http://localhost:8001}"
VIDEO_LIST="data/htm_align/splits/pilot_10.txt"
SOURCE_DIR="data/htm_align/videos"
LOG="results/htm_align/ablation_run.log"

mkdir -p results/htm_align

echo "=== Ablation run started at $(date) ===" | tee "$LOG"
echo "Base URL: $BASE_URL" | tee -a "$LOG"
echo "Transcription URL: $TRANSCRIPTION_URL" | tee -a "$LOG"
echo "" | tee -a "$LOG"

MODES=("vision-only" "vision-text" "heuristic" "gemini-grouped" "full-refined")

for mode in "${MODES[@]}"; do
  echo ">>> Starting mode: $mode at $(date)" | tee -a "$LOG"
  .venv/bin/python3 scripts/eval/batch_segment.py \
    --mode "$mode" \
    --video-list "$VIDEO_LIST" \
    --source-dir "$SOURCE_DIR" \
    --base-url "$BASE_URL" \
    --transcription-url "$TRANSCRIPTION_URL" \
    --no-wait \
    --skip-existing \
    --inter-video-delay 10 2>&1 | tee -a "$LOG"
  echo "<<< Finished mode: $mode at $(date)" | tee -a "$LOG"
  echo "" | tee -a "$LOG"
done

echo "=== All modes complete. Generating ablation table... ===" | tee -a "$LOG"
.venv/bin/python3 scripts/eval/evaluate_segments.py \
  --ablation \
  --video-list "$VIDEO_LIST" 2>&1 | tee -a "$LOG"

echo "=== Ablation run finished at $(date) ===" | tee -a "$LOG"
