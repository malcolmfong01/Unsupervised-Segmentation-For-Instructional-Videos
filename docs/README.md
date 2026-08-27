# FYP Documentation Index

Documentation for **Unsupervised Action Segmentation and Scene Understanding in Instructional Videos** — Alan Wong's FYP (2024/2025), reimplemented with Next.js.

## Quick start

**Copy-paste instructions:** see the root [README.md](../README.md) (step-by-step for beginners).

**Defaults:** `gemini-2.5-flash` + `distil-large-v3` (free tier / local).

## Documentation map

| Doc | Contents |
|-----|----------|
| [01-project-overview.md](01-project-overview.md) | Goals, video domains, key outcomes |
| [02-architecture.md](02-architecture.md) | Production vs research paths, system diagrams |
| [03-production-pipeline.md](03-production-pipeline.md) | Upload → Whisper → Gemini → UI (original Flask flow) |
| [04-research-pipeline.md](04-research-pipeline.md) | Legacy dev-space: frames, PySceneDetect, ResNet, BLIP |
| [05-data-and-benchmarks.md](05-data-and-benchmarks.md) | Benchmark videos, ground truths, benchmark JSON |
| [06-api-and-json-contracts.md](06-api-and-json-contracts.md) | API routes, JSON schemas, prompts, env vars |
| [07-model-recommendations.md](07-model-recommendations.md) | Model choices per pipeline stage |
| [08-original-file-map.md](08-original-file-map.md) | Legacy file → new location mapping |

## Repository layout (reimplementation)

```
/
├── docs/                    # This folder
├── data/benchmark-videos/   # Benchmark videos (~149 .mpg, mpg gitignored)
├── reference/               # FYP report, sample outputs, screenshots
├── legacy/                  # Archived original implementation (gitignored)
├── apps/web/                # Next.js application
├── services/transcription/  # FastAPI + faster-whisper
├── packages/shared/         # Shared types and utilities
├── scripts/                 # Research CLI tools
└── storage/uploads/         # Runtime uploads (gitignored)
```

## Original vs new stack

| Layer | Original | Reimplementation |
|-------|----------|------------------|
| Web UI | Flask + Jinja | Next.js 15 (App Router) |
| Transcription | `video_transcriber.py` in-process | FastAPI microservice |
| Segmentation/summary | `video_processor.py` | Next.js API routes + `@google/genai` |
| Research tools | `legacy/dev-space/` scripts | `scripts/` CLIs |
