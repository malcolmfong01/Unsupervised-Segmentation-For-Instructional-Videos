# Research Pipeline

> **Historical.** This covers the abandoned visual clustering exploration (ResNet50 + KMeans). The current pipeline uses Gemini 2.5 Flash + faster-whisper. See [09-evaluation-pipeline.md](09-evaluation-pipeline.md) for the active evaluation system.

Offline experiments under `scripts/` explore visual and audio unsupervised segmentation. These tools are **not** called by the Next.js app unless you integrate them yourself.

## Overview

```mermaid
flowchart LR
  Video --> Frames[1 FPS extraction]
  Frames --> ResNet[ResNet50 features]
  ResNet --> KMeans[KMeans + silhouette]
  KMeans --> BLIP[BLIP captions on cluster reps]
  Video --> PSD[PySceneDetect]
  PSD --> Clips[Scene clip MP4s]
```

## Scripts

| Script | Purpose |
|--------|---------|
| `scripts/research/extract_frames.py` | OpenCV: one JPEG per second from a video |
| `scripts/research/scene_detect.py` | PySceneDetect content or adaptive scene boundaries; export scene MP4s |
| `scripts/research/cluster_frames.py` | ResNet50 features + temporal-weighted KMeans; silhouette sweep k=2..10; t-SNE plot; optional BLIP captions on representative frames |
| `scripts/research/caption_image.py` | BLIP image captioning on a single image |

### Clustering details (`cluster_frames.py`)

- ResNet50 (ImageNet weights), 224×224 normalization
- Temporal feature: CNN features concatenated with scaled time indices (`temporal_weight=0.1`)
- Optimal k: argmax silhouette over k ∈ [2, 10]
- Outputs: cluster folders, silhouette plot, t-SNE visualization

### Scene detection (`scene_detect.py`)

- **Content detector:** hard cuts and content changes
- **Adaptive detector:** `--detector adaptive` for variable frame rate / motion

Run from the project root, for example:

```bash
python scripts/research/extract_frames.py --video path/to/video.mp4 --out frames/
python scripts/research/scene_detect.py --video path/to/video.mp4 --out scenes/
python scripts/research/cluster_frames.py --frames frames/ --out clusters/
```

## Production vs research

The deployed app uses **Gemini** for multimodal step segmentation and **Whisper** for speech alignment. Visual clustering and PySceneDetect support methodology and benchmarks but are not part of the live upload API.
