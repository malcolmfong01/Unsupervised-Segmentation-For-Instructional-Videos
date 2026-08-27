# Research Pipeline (legacy/dev-space)

The original `legacy/dev-space/` folder contains **offline experiments** that explore visual and audio unsupervised segmentation. None of these scripts are imported by `app.py`.

## Overview

```mermaid
flowchart LR
  Video --> Frames[1 FPS extraction]
  Frames --> ResNet[ResNet50 features]
  ResNet --> KMeans[KMeans + silhouette]
  KMeans --> BLIP[BLIP captions on cluster reps]
  Video --> PSD[PySceneDetect]
  PSD --> Clips[Scene clip MP4s]
  Video --> WhisperDev[Whisper prototypes]
  Video --> GeminiDev[Gemini segmentvid.py]
  GeminiDev --> Match[matchwords.py]
  WhisperDev --> Match
```

## Audio Feature (`legacy/dev-space/Audio Feature/`)

| File | Purpose |
|------|---------|
| `audioTranscript.py` | ffmpeg → WAV; faster-whisper segment-level output |
| `audioTranscript(words).py` | Same with word-level timestamps (prototype of production transcriber) |
| `requirements.txt` | faster-whisper, torch, openai-whisper |

## Video Processing (`legacy/dev-space/Video Processing/`)

| File | Purpose |
|------|---------|
| `get_frames.py` | OpenCV: one JPEG per second (`CAP_PROP_POS_MSEC`) |

**Note:** `__main__` uses hardcoded Windows paths (`C:/Users/Alan Wong/...`). Reimplemented as `scripts/extract_frames.py` with CLI args.

## Frame Analysis (`legacy/dev-space/Frame Analysis/`)

| File | Purpose |
|------|---------|
| `OpenCV_analyze_frames.py` | ResNet50 features + temporal-weighted KMeans; silhouette sweep k=2..10; t-SNE plot; BLIP captions on representative frames |
| `PySceneDetect_ContentSplit.py` | `ContentDetector` scene boundaries; export scene MP4s |
| `PySceneDetect_AdaptiveSplit.py` | `AdaptiveDetector` variant |
| `PySceneDetect_ManualFeedback.py` | Auto detect + OpenCV GUI for manual boundary edits |

**Clustering details (`OpenCV_analyze_frames.py`):**

- ResNet50 (`pretrained=True`), ImageNet normalization, 224×224
- Temporal feature: `hstack(cnn_features, temporal_weight * time_indices)` with `temporal_weight=0.1`
- Optimal k: argmax silhouette score over k ∈ [2, 10]
- Output: cluster folders, silhouette plot, t-SNE visualization

## Image Captioning (`legacy/dev-space/Image Captioning/`)

| File | Purpose |
|------|---------|
| `image_caption.py` | `Salesforce/blip-image-captioning-base` on single image `froth_milk.jpg` |

## Google Gemini (`legacy/dev-space/Google Gemini/`)

| File | Purpose |
|------|---------|
| `segmentvid.py` | Standalone CLI: upload video → Gemini → `{name}_segments.json` (no transcription merge) |
| `example.env` | `GEMINI_API_KEY` template |

Precursor to production `video_processor.py`.

## Segments with Transcription (`legacy/dev-space/Segments with Transcription/`)

| File | Purpose |
|------|---------|
| `matchwords.py` | Post-process: align `word_timestamps.txt` to segment JSON → add `Transcription` |

Logic duplicated in production `video_processor.generate_segments()`.

## Reimplementation (`scripts/`)

| Script | Replaces |
|--------|----------|
| `scripts/extract_frames.py` | `get_frames.py` |
| `scripts/scene_detect.py` | PySceneDetect trio |
| `scripts/cluster_frames.py` | `OpenCV_analyze_frames.py` |
| `scripts/caption_image.py` | `image_caption.py` |

Run independently; not connected to Next.js unless integrated later.

## Why research was not in production

The FYP report describes a multimodal methodology, but the deployed app converged on **Gemini-only visual understanding** plus **Whisper for speech alignment**. Visual clustering and PySceneDetect informed the write-up and experiments but were not orchestrated in the Flask routes.
