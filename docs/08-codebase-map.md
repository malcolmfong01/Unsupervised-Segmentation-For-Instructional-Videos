# Codebase Map

Where the main production and shared code lives.

## Web application (`apps/web`)

| Path | Role |
|------|------|
| `app/page.tsx` | Main upload and results page |
| `app/api/upload/route.ts` | Upload, mpg transcode, trigger transcription |
| `app/api/process/route.ts` | Combined Gemini segments + summary (web UI) |
| `app/api/segments/route.ts` | Gemini segmentation + Whisper merge (standalone / eval) |
| `app/api/summary/route.ts` | Gemini summary (standalone) |
| `app/api/status/route.ts` | Health check for transcription + Gemini config |
| `app/api/uploads/[filename]/route.ts` | Serve uploaded media |
| `hooks/useSystemStatus.ts` | Poll `/api/status` (15s + window focus refetch) |
| `lib/gemini.ts` | Gemini upload, streaming JSON, segment/summary generation |
| `lib/transcription-client.ts` | HTTP client to transcription service |
| `components/SystemStatus.tsx` | Service readiness panel |
| `components/UploadForm.tsx` | File upload UI |
| `components/VideoProcessor.tsx` | Generate results + segment/summary tabs |
| `components/SegmentTable.tsx` | Chapter table |
| `components/SummaryCard.tsx` | Summary display |

## Transcription service (`services/transcription`)

| Path | Role |
|------|------|
| `main.py` | FastAPI app (`/health`, `/transcribe`) |
| `transcriber.py` | FFmpeg audio extract + faster-whisper |

## Shared package (`packages/shared`)

| Module | Role |
|--------|------|
| `types.ts` | Segment and summary TypeScript types |
| `transcription.ts` | Parse word timestamps, attach speech to segments |
| `prompts.ts` | Gemini segmentation and summary prompts |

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
| `evaluate_segments.py` | Count accuracy, R@1, temporal IoU → `metrics.csv` / `summary.json` |
| `convert_htm_align_gt.py` | Download + convert HTM-Align JSON to per-video GT |
| `download_htm_align_videos.py` | Download HTM-Align videos via yt-dlp |
| `convert_crosstask_gt.py` | Download + convert CrossTask annotations to GT JSON |

### Research (`scripts/research/`)

| Script | Role |
|--------|------|
| `extract_frames.py` | 1 FPS frame export |
| `scene_detect.py` | PySceneDetect scene splits |
| `cluster_frames.py` | ResNet + KMeans clustering |
| `caption_image.py` | BLIP captions |

### Test (`scripts/test/`)

| Script | Role |
|--------|------|
| `validate_benchmark_schema.ts` | Validate benchmark result JSON schema |
| `test_transcription_merge.mjs` | Transcription merge tests |

## Data and runtime

| Path | Role |
|------|------|
| `data/benchmark-videos/` | Benchmark `.mpg` sets (large files gitignored) |
| `data/eval/tier_a/` | Tier A manifest, coffee GT, video lists |
| `data/htm_align/` | HTM-Align annotations, GT, splits |
| `data/crosstask/` | CrossTask GT (stretch) |
| `results/` | Eval outputs (gitignored) |
| `reference/` | Sample segment JSON, report, screenshots |
| `storage/uploads/` | Runtime uploads and outputs (gitignored) |
