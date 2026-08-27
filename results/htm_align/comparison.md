# HTM-Align evaluation comparison

Published methods **retrieve a timestamp from video** for each narration (trained on HowTo100M). This repo **groups Whisper word timestamps** into segments (no HowTo100M training). R@1 is the same *definition* (predicted start inside the GT interval) but **not the same protocol**: papers score **80 videos** and do not use ASR times at test (Mavroudi/VINA “global” setup); we score a **random 30-video sample** (seed 42) and **start from ASR**. IoU@0.5 / mIoU are **not reported** on HTM-Align in TAN or VINA — those columns are ours only.

Sources:

- Han, Xie, Zisserman. *Temporal Alignment Networks for Long-term Video*. CVPR 2022. Numbers from the [HTM-Align README](https://github.com/TengdaHan/TemporalAlignNet/tree/main/htm_align).
- Mavroudi, Afouras, Torresani. *Learning to Ground Instructional Articles in Videos through Narrations*. ICCV 2023 (VINA). Table 1: HTM-Align R@1.

## Published HTM-Align R@1 (80 videos)

| Method | Inference window | R@1 | ROC-AUC | Notes |
|--------|------------------|----:|--------:|-------|
| CLIP ViT-B/32 | global | 17.5 | 70.9* | TAN repo |
| CLIP ViT-B/32 | 64s moving window | 23.4 | 70.9* | TAN repo |
| MIL-NCE | global | 28.7 | 73.3* | TAN repo |
| MIL-NCE | 64s moving window | 34.2 | 73.4* | TAN repo |
| TAN (HTM-370K, exp-D) | 64s moving window | 49.8 | 75.1 | TAN repo (paper often cites **49.4**) |
| VINA (Mavroudi et al.) | global (no ASR time prior) | **66.5 ± 0.9** | — | ICCV 2023 Table 1 |

\*Alignability via max cosine similarity over time (no dedicated classifier).

## This repo

Profile: `htm-align`. Predictions: Whisper-anchored phrases + heuristic grouping (and optional Gemini grouping/labels). Last **complete** n=30 score is a **mixed** set (5 Gemini grouping + 25 heuristic restored), 27 Aug 2026 (`summary.json`): R@1 **0.821**, mIoU **0.457**, IoU@0.5 **0.414**. Pure heuristic baseline (7 Jul) was essentially the same. Gemini grouping is **5/30** (`---0tKA3iYI`, `--1tgx27xrM`, `--3t0-oT8Y0`, `--nFF98UaVQ`, `-0lIPWuuTW8`); remaining IDs in `data/htm_align/splits/gemini_retry.txt`. Free-tier **20 requests/day** blocks finishing (~several Gemini calls per video).

| Run | n | R@1 | mIoU | IoU@0.1 | IoU@0.3 | IoU@0.5 |
|-----|--:|----:|-----:|--------:|--------:|--------:|
| Sample 10, seed 42, IoU refine | 10 | 0.864 | 0.418 | — | — | 0.282 |
| Sample 30, seed 42, heuristic grouping | **30** | **0.821** | **0.456** | **0.947** | **0.745** | **0.411** |
| Sample 30 mixed (5 Gemini + 25 heuristic) | **30** | **0.821** | **0.457** | **0.947** | **0.745** | **0.414** |
| Sample 30 + Gemini grouping (all) | 30 | blocked (5/30; free-tier 20 req/day) | — | — | — | — |
| Full 80 | 80 | pending | pending | pending | pending | pending |

Per-video sample-10 table (archived):

| Video | GT | Pred | R@1 | mIoU |
|-------|---:|-----:|----:|-----:|
| `--3t0-oT8Y0` | 7 | 106 | 1.000 | 0.437 |
| `--8UXbprtJo` | 13 | 153 | 0.923 | 0.434 |
| `--nFF98UaVQ` | 5 | 113 | 0.800 | 0.357 |
| `--q1-AUFbgA` | 12 | 99 | 0.917 | 0.420 |
| `-0XlcSx1lNs` | 17 | 36 | 0.588 | 0.279 |
| `-0lIPWuuTW8` | 11 | 87 | 0.909 | 0.386 |
| `-0og5HrzhpY` | 15 | 258 | 0.933 | 0.462 |
| `-3O60sQ1pBo` | 10 | 33 | 0.900 | 0.525 |
| `-3vbOxEDktY` | 10 | 57 | 0.900 | 0.470 |
| `-7I7-9Amsqk` | 13 | 144 | 0.769 | 0.411 |
| **Mean** | — | — | **0.864** | **0.418** |

### How to read this for the report

- **Lead with R@1 (and IoU@0.1).** On n=30, R@1 **82.1%** is above published *retrieval* R@1 (TAN ~50%, VINA ~66.5%) because Whisper already timestamps speech. State that caveat in the write-up.
- **IoU@0.5 (~41%)** is the weak number: predictions are denser/shorter than sparse GT. Papers do not publish this metric on HTM-Align.
- Do **not** claim SOTA on the TAN/VINA protocol without a 80-video, no-ASR-prior retrieval setup.

## Commands (n=30)

```bash
# apps/web/.env.local: SEGMENTATION_PROFILE=htm-align
# Resume remaining Gemini grouping only:
python3 scripts/eval/batch_segment.py \
  --video-list data/htm_align/splits/gemini_retry.txt \
  --skip-transcribe --skip-existing
python3 scripts/eval/evaluate_segments.py
```
