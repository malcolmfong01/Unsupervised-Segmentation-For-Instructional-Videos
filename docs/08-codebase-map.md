# Codebase Map

Where the main production and shared code lives.

## Web application (`apps/web`)

| Path | Role |
|------|------|
| `app/page.tsx` | Main upload and results page |
| `app/api/upload/route.ts` | Upload, mpg transcode, trigger transcription |
| `app/api/segments/route.ts` | Gemini segmentation + Whisper merge |
| `app/api/summary/route.ts` | Gemini summary |
| `app/api/uploads/[...path]/route.ts` | Serve uploaded media |
| `lib/gemini.ts` | Gemini upload, streaming JSON, segment/summary generation |
| `lib/transcription-client.ts` | HTTP client to transcription service |
| `components/UploadForm.tsx` | File upload UI |
| `components/VideoProcessor.tsx` | Segment/summary actions |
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

## Research CLIs (`scripts/`)

| Script | Role |
|--------|------|
| `extract_frames.py` | 1 FPS frame export |
| `scene_detect.py` | PySceneDetect scene splits |
| `cluster_frames.py` | ResNet + KMeans clustering |
| `caption_image.py` | BLIP captions |

## Setup scripts (`scripts/`)

| Script | Role |
|--------|------|
| `setup.sh` | One-time install (FFmpeg check, venv, `npm install`, `.env.local`) |
| `run-all.sh` | Start transcription + Next.js in one terminal |
| `start-transcription.sh` | Transcription service only |
| `start-web.sh` | Next.js dev server only |
| `lib/transcription-venv.sh` | Create or repair `services/transcription/.venv` |

## Data and runtime

| Path | Role |
|------|------|
| `data/benchmark-videos/` | Benchmark `.mpg` sets (large files gitignored) |
| `reference/` | Sample segment JSON, report, screenshots |
| `storage/uploads/` | Runtime uploads and outputs (gitignored) |
