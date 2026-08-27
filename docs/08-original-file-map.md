# Original File Map

Maps legacy files (under `legacy/`, gitignored) to the reimplementation.

## Production (Flask → Next.js)

| Original | New location | Notes |
|----------|--------------|-------|
| `app.py` | `apps/web/app/api/upload/route.ts`, `segments/route.ts`, `summary/route.ts` | Flask routes → Next API |
| `video_transcriber.py` | `services/transcription/transcriber.py` | FastAPI service |
| `video_processor.py` | `apps/web/lib/gemini.ts`, `packages/shared/src/transcription.ts` | Gemini + merge |
| `templates/index.html` | `apps/web/app/page.tsx` | React page |
| `static/js/script.js` | `apps/web/components/SegmentTable.tsx`, `SummaryCard.tsx`, `VideoProcessor.tsx` | React components |
| `static/css/style.css` | `apps/web/app/globals.css` | Global styles |
| `static/uploads/` | `storage/uploads/` | Runtime storage |
| `requirements.txt` | `apps/web/package.json`, `services/transcription/requirements.txt` | Split deps |
| `requirements-cpu.txt` | `services/transcription/requirements.txt` | CPU torch |
| `README.md` (root) | `README.md` (new), `docs/` | Project docs |

## Research (dev-space → scripts)

| Original | New location |
|----------|--------------|
| `dev-space/Video Processing/get_frames.py` | `scripts/extract_frames.py` |
| `dev-space/Frame Analysis/PySceneDetect_ContentSplit.py` | `scripts/scene_detect.py` |
| `dev-space/Frame Analysis/PySceneDetect_AdaptiveSplit.py` | `scripts/scene_detect.py --detector adaptive` |
| `dev-space/Frame Analysis/PySceneDetect_ManualFeedback.py` | Not ported (GUI); use scene_detect + manual edit |
| `dev-space/Frame Analysis/OpenCV_analyze_frames.py` | `scripts/cluster_frames.py` |
| `dev-space/Image Captioning/image_caption.py` | `scripts/caption_image.py` |
| `dev-space/Google Gemini/segmentvid.py` | Logic in `apps/web/lib/gemini.ts` |
| `dev-space/Segments with Transcription/matchwords.py` | `packages/shared/src/transcription.ts` |
| `dev-space/Audio Feature/audioTranscript*.py` | `services/transcription/` |

## Unchanged at repo root (renamed)

| Path | Purpose |
|------|---------|
| `data/benchmark-videos/` | Benchmark videos |
| `reference/` | FYP report, benchmarks, screenshots |
| `docs/` | This documentation set |

## Archived only (not reimplemented)

| Original | Reason |
|----------|--------|
| `ffmpeg/` (Windows binaries) | Use system FFmpeg |
| `dev-space/**/venv/` | Dev artifact |
| `static/assets/*.JPG` | Screenshots copied to `reference/screenshots/` |

## Shared package modules

| Concern | Module |
|---------|--------|
| Segment/summary types | `packages/shared/src/types.ts` |
| Parse word timestamps | `packages/shared/src/transcription.ts` |
| Attach transcription to segments | `packages/shared/src/transcription.ts` |
| Timestamp MM:SS → seconds | `packages/shared/src/transcription.ts` |
| Segmentation prompt | `packages/shared/src/prompts.ts` |
| Summary prompt | `packages/shared/src/prompts.ts` |
