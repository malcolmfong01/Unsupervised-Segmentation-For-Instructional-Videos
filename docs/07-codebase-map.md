# Codebase Map

Where the main production and shared code lives.

## Web application (`apps/web`)

| Path | Role |
|------|------|
| `app/page.tsx` | Recorded Paniaram pipeline-E exhibit (no live Gemini) |
| `app/lab/page.tsx` | Live upload + instructional Generate |
| `app/api/upload/route.ts` | Upload, mpg transcode, trigger transcription |
| `app/api/process/route.ts` | Combined Gemini segments + summary (web UI) |
| `app/api/segments/route.ts` | Gemini segmentation + Whisper merge (standalone / eval) |
| `app/api/summary/route.ts` | Gemini summary (standalone) |
| `app/api/status/route.ts` | Health check for transcription + Gemini config |
| `app/api/uploads/[filename]/route.ts` | Serve uploaded media |
| `hooks/useSystemStatus.ts` | Poll `/api/status` (15s + window focus refetch) |
| `hooks/useSpanPlayback.ts` | Play a chapter start→end on the HTML5 player |
| `lib/demo/` | Canned Paniaram segments + Whisper words |
| `lib/gemini/client.ts` | Gemini API client, video upload, file polling, word entries |
| `lib/gemini/stream.ts` | Streaming JSON with schema fallback |
| `lib/gemini/instructional.ts` | Instructional profile segmentation + summary |
| `lib/gemini/htm-align.ts` | HTM-Align pipeline: phrase grouping, labeling, boundary refinement |
| `lib/gemini/index.ts` | Barrel re-exports |
| `lib/transcription-client.ts` | HTTP client to transcription service |
| `components/SystemStatus.tsx` | Service readiness panel (`/lab`) |
| `components/UploadForm.tsx` | File upload UI |
| `components/DemoExhibit.tsx` | Canned homepage walkthrough |
| `components/PipelineStageCard.tsx` | Pipeline stage summary + expand |
| `components/VideoProcessor.tsx` | Generate results + segment/summary tabs |
| `components/SegmentTable.tsx` | Clickable chapter table (plays start→end) |
| `components/SummaryCard.tsx` | Summary display |

## Transcription service (`services/transcription`)

| Path | Role |
|------|------|
| `main.py` | FastAPI app (`/health`, `/transcribe`) |
| `transcriber.py` | FFmpeg audio extract + faster-whisper |

## Shared package (`packages/shared`)

| Module | Role |
|--------|------|
| `types.ts` | Segment, summary, and word-entry TypeScript types |
| `segmentation-config.ts` | Profile/granularity config, env-var resolution |
| `transcription.ts` | Parse word timestamps, phrase grouping, HTM-Align phrase units, speech merge |
| `prompts.ts` | Gemini segmentation, summary, HTM-Align labeling/grouping/refinement prompts |
| `schemas.ts` | JSON parsing/normalization for Gemini output, validation |
| `stream.ts` | Gemini streaming response utilities |
| `index.ts` | Barrel re-exports |

## Scripts (`scripts/`)

See [scripts/README.md](../scripts/README.md) for the full index.

### Dev (repo root under `scripts/`)

| Script | Role |
|--------|------|
| `setup.sh` | One-time install (FFmpeg check, venv, `npm install`, `.env.local`) |
| `run-all.sh` | Start transcription + Next.js in one terminal |
| `start-transcription.sh` | Transcription service only |
| `start-web.sh` | Next.js dev server only |
| `lib/transcription-venv.sh` | Create or repair `services/transcription/.venv` |

### Evaluation (`scripts/eval/`)

| Script | Role |
|--------|------|
| `batch_segment.py` | Sequential transcribe + `POST /api/segments` for a video list |
| `evaluate_segments.py` | R@1, mIoU, IoU@k scoring + ablation table → `metrics.csv` / `summary.json` / `report.md` |
| `lib/metrics.py` | Metric implementations: R@1, temporal IoU, Hungarian matching |
| `lib/io.py` | Ground-truth and prediction file I/O |
| `lib/common.py` | Shared constants and utilities |
| `lib/reports.py` | Report formatting |
| `run_ablation_all.sh` | Run all 5 ablation modes sequentially |
| `convert_htm_align_gt.py` | Download + convert HTM-Align JSON to per-video GT |
| `download_htm_align_videos.py` | Download HTM-Align videos via yt-dlp |
| `convert_crosstask_gt.py` | Download + convert CrossTask annotations to GT JSON |

### Research (`scripts/research/`) — historical, not used by active pipeline

| Script | Role |
|--------|------|
| `extract_frames.py` | 1 FPS frame export |
| `scene_detect.py` | PySceneDetect scene splits |
| `cluster_frames.py` | ResNet + KMeans clustering |
| `caption_image.py` | BLIP captions |

### Test (`scripts/test/`)

| Script | Role |
|--------|------|
| `test_evaluate_segments.py` | Unit tests for evaluation metrics (R@1, IoU, Hungarian matching) |
| `test_transcription_merge.mjs` | Transcription merge tests |
| `test_transcription_phrases.mjs` | Phrase grouping and HTM-Align phrase unit tests |
| `validate_benchmark_schema.ts` | Validate benchmark result JSON schema |

## Data and runtime

| Path | Role |
|------|------|
| `data/benchmark-videos/` | Benchmark `.mpg` sets (large files gitignored) |
| `data/htm_align/` | HTM-Align annotations, GT, splits |
| `data/crosstask/` | CrossTask GT (stretch) |
| `results/` | Eval outputs (predictions tracked; logs gitignored) |
| `legacy/` | Gitignored archive (Alan Flask app + old `reference/` kit) |
| `storage/uploads/` | Runtime uploads and outputs (gitignored) |
