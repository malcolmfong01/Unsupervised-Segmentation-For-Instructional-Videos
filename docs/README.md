# FYP Documentation Index

Documentation for **Unsupervised Action Segmentation and Scene Understanding in Instructional Videos** — Next.js application and pipelines.

## Quick start

From the repo root:

```bash
./scripts/setup.sh
# Set GEMINI_API_KEY in apps/web/.env.local
./scripts/run-all.sh
```

Open http://localhost:3000. See [README.md](../README.md) for troubleshooting and manual two-terminal setup.

**Defaults:** `gemini-2.5-flash` + `distil-large-v3` (free tier / local).

| npm script | Action |
|------------|--------|
| `npm run setup` | Install Python + Node deps, create `.env.local` |
| `npm run start` | Transcription (:8001) + Next.js (:3000) |
| `npm run dev:transcription` | Transcription only |
| `npm run dev:web` | Web app only |

## Documentation map

| Doc | Contents |
|-----|----------|
| [01-project-overview.md](01-project-overview.md) | Goals, video domains, key outcomes |
| [02-architecture.md](02-architecture.md) | System diagrams, components, dependencies |
| [03-production-pipeline.md](03-production-pipeline.md) | Upload → Whisper → Gemini → UI |
| [04-research-pipeline.md](04-research-pipeline.md) | Offline scripts: frames, PySceneDetect, ResNet, BLIP |
| [05-data-and-benchmarks.md](05-data-and-benchmarks.md) | Benchmark videos, ground truths, benchmark JSON |
| [06-api-and-json-contracts.md](06-api-and-json-contracts.md) | API routes, JSON schemas, prompts, env vars |
| [07-model-recommendations.md](07-model-recommendations.md) | Model choices per pipeline stage |
| [08-codebase-map.md](08-codebase-map.md) | Source file layout |
| [09-evaluation-pipeline.md](09-evaluation-pipeline.md) | HTM-Align eval: metrics, modes, scripts |

## Evaluation pipeline

Run ablation experiments against HTM-Align ground truth:

```bash
# Segment 10 pilot videos in vision-only mode (Row A)
python scripts/eval/batch_segment.py --mode vision-only --video-list data/htm_align/splits/pilot_10.txt

# Segment with heuristic grouping (Row C)
python scripts/eval/batch_segment.py --mode heuristic --video-list data/htm_align/splits/pilot_10.txt

# Segment with Gemini grouping (Row D, default)
python scripts/eval/batch_segment.py --mode gemini-grouped --video-list data/htm_align/splits/pilot_10.txt

# Evaluate a single mode
python scripts/eval/evaluate_segments.py --predictions results/htm_align/predictions_vision_only

# Generate ablation comparison table across all modes
python scripts/eval/evaluate_segments.py --ablation
```

Available modes: `vision-only`, `vision-text`, `heuristic`, `gemini-grouped`, `full-refined`.

Results go to `results/htm_align/<mode_dir>/`. See [09-evaluation-pipeline.md](09-evaluation-pipeline.md) for metric definitions and full usage.

## Repository layout

```
/
├── docs/                    # This folder
├── data/benchmark-videos/   # Benchmark videos (~149 .mpg, mpg gitignored)
├── reference/               # FYP report, sample outputs, screenshots
├── apps/web/                # Next.js application
├── services/transcription/  # FastAPI + faster-whisper
├── packages/shared/         # Shared types and utilities
├── scripts/                 # setup.sh, run-all.sh, research CLIs
└── storage/uploads/         # Runtime uploads (gitignored)
```

## Stack

| Layer | Implementation |
|-------|----------------|
| Web UI | Next.js 16 (App Router) |
| Transcription | FastAPI + faster-whisper |
| Segmentation / summary | Next.js API routes + `@google/genai` |
| Research tools | `scripts/` CLIs |
