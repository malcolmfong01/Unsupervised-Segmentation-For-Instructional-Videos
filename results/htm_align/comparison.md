# HTM-Align evaluation comparison

The method in this repo is pipeline **E** (`full-refined`): Whisper phrases → Gemini grouping/titles → `refineBoundaries`. R@1 matches the supervisor definition (predicted **start** inside the GT interval), averaged over videos.

Published retrieval methods (TAN, VINA, NSVA) take **given narration sentences** and search the video. E **invents chapters** and mostly keeps ASR clocks. Same metric formula, different input/output. Papers score **80 videos**. [IoU@0.5](mailto:IoU@0.5) / mIoU are **not** published on HTM-Align in TAN or VINA.

Sources:

- Han, Xie, Zisserman. _Temporal Alignment Networks for Long-term Video_. CVPR 2022. Numbers from the [HTM-Align README](https://github.com/TengdaHan/TemporalAlignNet/tree/main/htm_align).
- Mavroudi, Afouras, Torresani. _Learning to Ground Instructional Articles in Videos through Narrations_. ICCV 2023 (VINA). Table 1: HTM-Align R@1.
- Li et al. NaSVA, ECCV 2024.

## Published HTM-Align R@1 (80 videos, grounding)

| Method                 | Inference window           | R@1            | Notes                                                  |
| ---------------------- | -------------------------- | -------------- | ------------------------------------------------------ |
| CLIP ViT-B/32          | 64s moving window          | 23.4           | TAN repo                                               |
| MIL-NCE                | 64s moving window          | 34.2           | TAN repo                                               |
| TAN (HTM-370K)         | 64s moving window          | 49.8           | TAN repo (paper often cites **49.4**)                  |
| VINA (Mavroudi et al.) | global (no ASR time prior) | **66.5 ± 0.9** | ICCV 2023 Table 1; **1 prediction per query sentence** |
| NSVA (Li et al.)       | global                     | **71.6**       | InternVideo + official ckpt                            |

Do not claim E beats VINA/NSVA. Different task (chapter discovery vs sentence grounding), different n.

## This repo — pipeline E (discovery)

Results: `results/htm_align/eval_e_n40/` on `data/htm_align/splits/sample_40.txt`. Start-in-interval is the column stored as `r1`. The draw was not recorded, so this is not a verified random sample of the 80.

| Method                    | n      | Start-in-interval | mIoU  | IoU@0.5 | pred/GT |
| ------------------------- | ------ | ----------------- | ----- | ------- | ------- |
| **E full-refined**        | **40** | **0.598**         | **0.462** | **0.475** | **2.988** |

Oral demo tape is `-0XlcSx1lNs` (Paniaram), inside this 40.

## Boundary edit on the 4 Oct grouping files (5 Oct 2026)

Same ten videos as `ablation_e0c56a3`, grouping JSON held fixed, `refineBoundaries` only. Model `gemini-3.6-flash`, temperature 0.4. This is not a split of the 40-video row above.

| | n | Start-in-interval | mIoU | IoU@0.5 | pred/GT |
| --- | --- | --- | --- | --- | --- |
| Before (gemini-grouped) | 10 | 0.632 | 0.436 | 0.371 | 3.754 |
| After (boundary edit) | 10 | 0.636 | 0.505 | 0.534 | 3.754 |

The seed-0 spread of the paired difference is −0.027–0.044 for start-in-interval and 0.079–0.245 for IoU@0.5. Six of the 68 shifts past 3 seconds are at index 29. The seventh batch-tail shift is `--SjTRJyp4w` at index 59. Putting those endpoints back leaves IoU@0.5 at 0.464.

## 10-video ablation (29 Aug 2026, `pilot_10.txt`)

Used to choose E. Incomplete D/E rows were Gemini timeouts. These rows are not the 4 Oct 2026 table in the examination report. That table is `results/htm_align/ablation_e0c56a3/`.

| Row | Mode           | n   | R@1       | mIoU      | [IoU@0.1](mailto:IoU@0.1) | [IoU@0.3](mailto:IoU@0.3) | [IoU@0.5](mailto:IoU@0.5) | Uses ASR clocks |
| --- | -------------- | --- | --------- | --------- | ------------------------- | ------------------------- | ------------------------- | --------------- |
| A   | vision-only    | 10  | 0.326     | 0.264     | 0.531                     | 0.408                     | 0.232                     | No              |
| B   | vision-text    | 10  | 0.209     | 0.202     | 0.403                     | 0.285                     | 0.184                     | No              |
| C   | heuristic      | 10  | 0.495     | 0.326     | 0.763                     | 0.502                     | 0.280                     | Yes             |
| D   | gemini-grouped | 7   | 0.515     | 0.388     | 0.843                     | 0.614                     | 0.365                     | Yes             |
| E   | full-refined   | 8   | **0.621** | **0.388** | 0.772                     | 0.570                     | **0.389**                 | Yes             |

Rows A/B are closer to published grounding (no ASR time prior). C–E are the product path. Unmerged Whisper dumps inflate R@1 via extra starts; do not cite them.
