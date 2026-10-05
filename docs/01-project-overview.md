# Project Overview

## Title

**Unsupervised Action Segmentation and Scene Understanding in Diverse Instructional Videos**

## Problem statement

Long instructional videos (coffee brewing, CPR, jump-starting a car, changing a tire, repotting plants) are hard to navigate. Manual chapter markers do not scale. This project explores **unsupervised** methods to split videos into meaningful action steps using **audio and visual** cues, without training custom models on labeled segment data.

## Core capabilities

1. **Action segmentation** — Divide a video into instructional steps with title, timestamps, description, and aligned speech transcription.
2. **Video summary** — Produce structured summary JSON (title, duration, main points, paragraph summary, keywords).
3. **Web upload workflow** — User uploads a video, waits for transcription, then generates segments and summary together.

## Production pipeline

**Faster Whisper** (word-level ASR) and **Google Gemini** (multimodal segmentation and summary) power the web app. Scope and metrics: [00-requirements.md](00-requirements.md). Architecture: [02-architecture.md](02-architecture.md). End-to-end flow: [03-production-pipeline.md](03-production-pipeline.md).

## Benchmark evaluation

Quantitative evaluation uses the **HTM-Align** benchmark (80 cooking videos with ground-truth alignable sentences). A 5-mode ablation (vision-only through full Gemini+Whisper pipeline) isolates the contribution of each component. See [08-evaluation-pipeline.md](08-evaluation-pipeline.md) for metrics and modes, [09-experiment-log.md](09-experiment-log.md) for results.

## Goals

1. **End-to-end workflow** — Upload → transcribe → segments + summary.
2. **Modular structure** — Monorepo with Next.js, typed contracts, separated transcription service.
3. **Clear UI** — React components for upload, segment table, and summary card.
4. **Benchmarks** — HTM-Align evaluation with ablation across modality configurations.
