# Scripts

| Folder | Purpose |
|--------|---------|
| **Root** (`setup.sh`, `run-all.sh`, …) | Dev environment — install deps and start services |
| **`eval/`** | HTM-Align batch inference, scoring, dataset converters |
| **`report/`** | `review_numbers.py` — recomputes the report's baseline and comparison numbers. No model call |
| **`test/`** | Schema checks and unit tests |

Python deps: `pip install -r scripts/requirements.txt` (plus `yt-dlp` for HTM-Align video download).

## Dev (repo root)

```bash
./scripts/setup.sh
./scripts/run-all.sh
```

Or: `npm run setup`, `npm run start`.

## Evaluation (`eval/`)

| Script | Role |
|--------|------|
| `batch_segment.py` | Transcribe + segment videos via local API |
| `evaluate_segments.py` | R@1 and IoU metrics → `metrics.csv`, `summary.json`, `report.md` |
| `audit_boundary_edit.py` | Count timestamp edits and write a ±3 second endpoint clamp. No model call |
| `build_whisper_predictions.mjs` | Rebuild predictions from cached word timestamps (no Gemini) |
| `convert_htm_align_gt.py` | Convert HTM-Align JSON to per-video GT |
| `download_htm_align_videos.py` | Download videos via yt-dlp |
| `lib/` | Metrics, I/O, and report helpers |

Set `SEGMENTATION_PROFILE=htm-align` in `apps/web/.env.local` before batch segmentation.

Pipeline E headline. The scored list is 40 videos. The draw was not recorded. This command rescores saved JSON and does not call the model.

```bash
python3 scripts/eval/evaluate_segments.py \
  --predictions results/htm_align/predictions_refined \
  --ground-truth data/htm_align/gt \
  --video-list data/htm_align/splits/sample_40.txt \
  --output results/htm_align/eval_e_n40
```

See [SETUP.md](../SETUP.md#htm-align-evaluation) for the full workflow.

## Test (`test/`)

```bash
python3 scripts/test/test_evaluate_segments.py
npm run validate:benchmarks
```
