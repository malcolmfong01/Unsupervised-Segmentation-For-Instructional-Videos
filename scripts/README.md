# Scripts

| Folder | Purpose |
|--------|---------|
| **Root** (`setup.sh`, `run-all.sh`, …) | Dev environment — install deps and start services |
| **`eval/`** | Tier A + B evaluation — batch inference, scoring, dataset converters |
| **`research/`** | Unsupervised research pipeline — frames, scenes, clustering, captions |
| **`test/`** | Schema checks and unit-style tests |

Python deps for eval + research: `pip install -r scripts/requirements.txt` (plus `yt-dlp` for HTM-Align video download).

## Dev (repo root)

```bash
./scripts/setup.sh              # one-time install
./scripts/run-all.sh            # transcription + web
./scripts/start-transcription.sh
./scripts/start-web.sh
```

Or: `npm run setup`, `npm run start`, `npm run dev:transcription`.

## Evaluation (`eval/`)

| Script | Role |
|--------|------|
| `batch_segment.py` | Transcribe + `POST /api/segments` for a video list |
| `evaluate_segments.py` | Count accuracy, R@1, temporal IoU → `metrics.csv` / `summary.json` |
| `convert_htm_align_gt.py` | Download + convert HTM-Align JSON to per-video GT |
| `download_htm_align_videos.py` | Download HTM-Align videos via yt-dlp |
| `convert_crosstask_gt.py` | Convert CrossTask release zip to GT JSON |

```bash
python3 scripts/eval/batch_segment.py --manifest data/eval/tier_a/manifest.json ...
python3 scripts/eval/evaluate_segments.py --predictions results/tier_a/predictions ...
```

See [README.md](../README.md#evaluation-tier-a--b) for full commands.

## Research (`research/`)

| Script | Role |
|--------|------|
| `extract_frames.py` | 1 FPS frame export (OpenCV) |
| `scene_detect.py` | PySceneDetect scene boundaries |
| `cluster_frames.py` | ResNet + KMeans clustering |
| `caption_image.py` | BLIP image captioning |

See [docs/04-research-pipeline.md](../docs/04-research-pipeline.md).

## Test (`test/`)

| Script | Role |
|--------|------|
| `validate_benchmark_schema.ts` | Validate `reference/benchmark-results/` JSON schema |
| `test_transcription_merge.mjs` | Transcription merge helper tests |

```bash
npm run validate:benchmarks
```
