# Scripts

| Folder | Purpose |
|--------|---------|
| **Root** (`setup.sh`, `run-all.sh`, …) | Dev environment — install deps and start services |
| **`eval/`** | HTM-Align batch inference, scoring, dataset converters |
| **`research/`** | Unsupervised research pipeline — frames, scenes, clustering, captions |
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
| `build_whisper_predictions.mjs` | Rebuild predictions from cached word timestamps (no Gemini) |
| `convert_htm_align_gt.py` | Convert HTM-Align JSON to per-video GT |
| `download_htm_align_videos.py` | Download videos via yt-dlp |
| `lib/` | Metrics, I/O, and report helpers |

Set `SEGMENTATION_PROFILE=htm-align` in `apps/web/.env.local` before batch segmentation.

Pipeline E headline (random 30):

```bash
python3 scripts/eval/evaluate_segments.py \
  --video-list data/htm_align/splits/n30.txt \
  --output results/htm_align/eval_e_n30
```

See [SETUP.md](../SETUP.md#htm-align-evaluation) for the full workflow.

## Research (`research/`)

See [docs/04-research-pipeline.md](../docs/04-research-pipeline.md).

## Test (`test/`)

```bash
python3 scripts/test/test_evaluate_segments.py
npm run validate:benchmarks
```
