# Project Overview

## Title

**Unsupervised Action Segmentation and Scene Understanding in Diverse Instructional Videos**

## Stack

- **Web:** Next.js 16 (App Router)
- **Speech:** faster-whisper via FastAPI (`services/transcription`)
- **Segmentation / summary:** Google Gemini (`apps/web/lib/gemini.ts`)

See the root [README.md](../README.md) for setup and defaults (`gemini-2.5-flash`, `distil-large-v3`).

## Problem statement

Long instructional videos (coffee brewing, CPR, jump-starting a car, changing a tire, repotting plants) are hard to navigate. Manual chapter markers do not scale. This project explores **unsupervised** methods to split videos into meaningful action steps using **audio and visual** cues, without training custom models on labeled segment data.

## Core capabilities

1. **Action segmentation** — Divide a video into instructional steps with title, timestamps, description, and aligned speech transcription.
2. **Video summary** — Produce structured summary JSON (title, duration, main points, paragraph summary, keywords).
3. **Web upload workflow** — User uploads a video, waits for transcription, then generates segments and summary together.
4. **Research experiments** (offline) — Frame extraction, scene detection, visual clustering, image captioning via `scripts/`.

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

## Benchmark notes

- Qualitative segmentation quality on instructional benchmarks (no automated metric script shipped in-repo)
- Structured chapters improve navigation
- Multimodal methodology: Gemini for visual step boundaries, Whisper for speech alignment

## Production pipeline

**Faster Whisper** (word-level ASR) and **Google Gemini** (multimodal segmentation and summary) power the web app. Offline visual tools in `scripts/` are optional and not required for upload → segments/summary.

## Goals

1. **End-to-end workflow** — Upload → transcribe → segments + summary.
2. **Modular structure** — Monorepo with Next.js, typed contracts, separated transcription service.
3. **Clear UI** — React components for upload, segment table, and summary card.
4. **Benchmarks** — `data/benchmark-videos/` and `reference/` for evaluation and comparison.
