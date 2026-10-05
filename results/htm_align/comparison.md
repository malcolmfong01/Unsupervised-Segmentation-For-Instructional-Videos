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

Results: `results/htm_align/eval_e_n30/` on `data/htm_align/splits/n30.txt` (random 30 from the 80). `sample_40.txt` is that same 30 plus 10 additional videos (`eval_e_n40/`).

| Method                    | n      | R@1       | mIoU      | [IoU@0.5](mailto:IoU@0.5) | pred/GT  |
| ------------------------- | ------ | --------- | --------- | ------------------------- | -------- |
| **E full-refined (n=30)** | **30** | **0.654** | **0.500** | **0.537**                 | **2.58** |

Oral demo tape is `-0XlcSx1lNs` (Paniaram), inside this 30.

## 10-video ablation (29 Aug 2026, `pilot_10.txt`)

Used to choose E. Incomplete D/E rows were Gemini timeouts.

| Row | Mode           | n   | R@1       | mIoU      | [IoU@0.1](mailto:IoU@0.1) | [IoU@0.3](mailto:IoU@0.3) | [IoU@0.5](mailto:IoU@0.5) | Uses ASR clocks |
| --- | -------------- | --- | --------- | --------- | ------------------------- | ------------------------- | ------------------------- | --------------- |
| A   | vision-only    | 10  | 0.326     | 0.264     | 0.531                     | 0.408                     | 0.232                     | No              |
| B   | vision-text    | 10  | 0.209     | 0.202     | 0.403                     | 0.285                     | 0.184                     | No              |
| C   | heuristic      | 10  | 0.495     | 0.326     | 0.763                     | 0.502                     | 0.280                     | Yes             |
| D   | gemini-grouped | 7   | 0.515     | 0.388     | 0.843                     | 0.614                     | 0.365                     | Yes             |
| E   | full-refined   | 8   | **0.621** | **0.388** | 0.772                     | 0.570                     | **0.389**                 | Yes             |

Rows A/B are closer to published grounding (no ASR time prior). C–E are the product path. Unmerged Whisper dumps inflate R@1 via extra starts; do not cite them.
