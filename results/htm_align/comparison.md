# HTM-Align evaluation comparison

Published methods **retrieve a timestamp from video** for each narration (trained on HowTo100M). This repo **groups Whisper word timestamps** into segments (no HowTo100M training). R@1 is the same *definition* (predicted start inside the GT interval) but **not the same protocol**: papers score **80 videos** and do not use ASR times at test (Mavroudi/VINA "global" setup); we score a **10-video pilot** and Rows C–E **start from ASR**. IoU@0.5 / mIoU are **not reported** on HTM-Align in TAN or VINA — those columns are ours only.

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

## This repo — 5-mode ablation (10 pilot videos, 29 Aug 2026)

Predictions have 19–70 segments per video.

| Row | Mode | n | R@1 | mIoU | IoU@0.1 | IoU@0.3 | IoU@0.5 | Protocol-comparable |
|-----|------|--:|----:|-----:|--------:|--------:|--------:|---------------------|
| A | vision-only | 10 | 0.326 | 0.264 | 0.531 | 0.408 | 0.232 | Yes (no ASR priors) |
| B | vision-text | 10 | 0.209 | 0.202 | 0.403 | 0.285 | 0.184 | Yes (no ASR priors) |
| C | heuristic | 10 | 0.495 | 0.326 | 0.763 | 0.502 | 0.280 | No (ASR timestamps) |
| D | gemini-grouped | 7 | 0.515 | 0.388 | 0.843 | 0.614 | 0.365 | No (ASR timestamps) |
| E | full-refined | 8 | **0.621** | **0.388** | 0.772 | 0.570 | **0.389** | No (ASR timestamps) |

Row D has n=7 and Row E has n=8 because some videos failed (Gemini timeout or JSON parse errors on free tier).

### How to read this for the report

- **Lead with the ablation table.** Row A/B are protocol-comparable to TAN/VINA (no ASR priors). Row A R@1=32.6% is below TAN (49.8%) — expected, since Gemini receives no speech information. This establishes the fair baseline.
- **Rows C–E show the value of ASR.** Adding Whisper timestamps (Row C) nearly doubles R@1 to 49.5%; Gemini semantic grouping (Row D) reaches 51.5%; boundary refinement (Row E) reaches **62.1%**.
- **mIoU is the weak metric.** Best mIoU is 38.8% (Rows D/E). Predictions are still denser than GT, diluting precision. Papers do not publish mIoU on HTM-Align.
- Do **not** claim SOTA on the TAN/VINA protocol without an 80-video, no-ASR-prior retrieval setup.

See [09-experiment-log.md](../../docs/09-experiment-log.md) for previous runs and pipeline change history.
