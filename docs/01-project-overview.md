# Project Overview

## Title

**Unsupervised Action Segmentation and Scene Understanding in Diverse Instructional Videos**

## Author and source

- **Author:** Alan Wong (FYP 2024/2025)
- **Upstream repo:** https://github.com/alan-wkm/alan-fyp-2024 (MIT)
- **Local archive:** `legacy/` (original Flask implementation, gitignored)

## Problem statement

Long instructional videos (coffee brewing, CPR, jump-starting a car, changing a tire, repotting plants) are hard to navigate. Manual chapter markers do not scale. This project explores **unsupervised** methods to split videos into meaningful action steps using **audio and visual** cues, without training custom models on labeled segment data.

## Core capabilities

1. **Action segmentation** — Divide a video into instructional steps with title, timestamps, description, and aligned speech transcription.
2. **Video summary** — Produce structured summary JSON (title, duration, main points, paragraph summary, keywords).
3. **Web upload workflow** — User uploads a video, waits for transcription, then requests segments or summary.
4. **Research experiments** (offline) — Frame extraction, scene detection, visual clustering, image captioning.

## Video domains (benchmark dataset)

Videos live under `data/benchmark-videos/` in five categories:

| Folder | Domain | Approx. count |
|--------|--------|---------------|
| `coffee/` | Espresso / coffee making | 30 |
| `cpr/` | CPR instruction | 30 |
| `jump-car/` | Jump-start car battery | 30 |
| `change-tire/` | Tire change | 30 |
| `repot/` | Plant repotting | 29 |

Format: mostly `.mpg` (MPEG). Demo video: `making-coffee.mp4` (referenced in ground truth file).

## Claimed results (from original README)

- ~90% segmentation accuracy (qualitative; no automated metric script in original repo)
- Structured chapters improve navigation
- Multimodal pipeline (visual + audio) described in methodology

## What actually runs in production (original)

Only **Faster Whisper** (speech) + **Google Gemini 2.0 Flash** (multimodal segmentation) are wired into the Flask app. Visual clustering and PySceneDetect scripts in `legacy/dev-space/` are research prototypes and were **not** integrated into the live web app.

## Reimplementation goals

1. **Behavior parity** — Same user-facing flow: upload → transcribe → segments or summary.
2. **Better structure** — Monorepo with Next.js, typed contracts, separated transcription service.
3. **Next.js UI** — Replace Flask/Jinja with React components.
4. **Preserve benchmarks** — Keep `data/benchmark-videos/` and `reference/` for evaluation.
