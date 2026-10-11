# Evaluation Pipeline

How to run HTM-Align benchmarks, metric definitions, and expected output structure.

## Metrics

| Metric                        | Definition                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **R@1**                       | For each GT segment `[start, end]`, check if any predicted segment's start falls inside. Average per video, then across videos. |
| **mIoU**                      | Hungarian assignment on temporal IoU matrix between predicted and GT segments. Average best-matched IoU.                        |
| **IoU@k** (k = 0.1, 0.3, 0.5) | Fraction of GT segments whose best-matched predicted segment has IoU > k.                                                       |

## Ablation Modes

| Row | Mode             | What Gemini receives                  | Grouping                                |
| --- | ---------------- | ------------------------------------- | --------------------------------------- |
| A   | `vision-only`    | Video only                            | N/A (Gemini determines boundaries)      |
| B   | `vision-text`    | Video + transcript words (no timing)  | N/A (Gemini determines boundaries)      |
| C   | `heuristic`      | Video + ASR phrases                   | Heuristic (punctuation, gaps, duration) |
| D   | `gemini-grouped` | Video + ASR phrases                   | Gemini semantic grouping                |
| E   | `full-refined`   | Video + ASR phrases + refinement pass | Gemini grouping + boundary adjustment   |

Rows A and B are protocol-equivalent to published baselines (no ASR time priors). Rows C–E use Whisper timestamps as segment boundaries. The method under evaluation is **E** (`full-refined`). Headline split: `sample_40.txt`, 40 videos whose draw was not recorded. Unweighted means: start-in-interval 0.598, IoU@0.5 0.475, pred/GT 2.988 (`results/htm_align/eval_e_n40/`).

## Scripts

### `batch_segment.py`

Runs segmentation on a video list through the Next.js API.

```bash
python3 scripts/eval/batch_segment.py \
  --mode full-refined \
  --video-list data/htm_align/splits/n30.txt \
  --skip-transcribe --skip-existing
```

Key flags:

- `--mode` — One of: `vision-only`, `vision-text`, `heuristic`, `gemini-grouped`, `full-refined`
- `--video-list` — Path to newline-separated video IDs
- `--output-dir` — Override default (otherwise `results/htm_align/<mode_dir>/`)
- `--skip-existing` — Don't re-process videos that already have predictions
- `--inter-video-delay` — Seconds between API calls (default 30s, reduces rate-limit hits)

### `evaluate_segments.py`

Scores predictions against ground truth.

```bash
# Pipeline E (the scored 40). Rebuilds the table from saved JSON; no new model call.
python3 scripts/eval/evaluate_segments.py \
  --predictions results/htm_align/predictions_refined \
  --ground-truth data/htm_align/gt \
  --video-list data/htm_align/splits/sample_40.txt \
  --output results/htm_align/eval_e_n40

# This reads results/htm_align/predictions_*, an earlier run.
# The 4 Oct 2026 table is results/htm_align/ablation_e0c56a3/.
python3 scripts/eval/evaluate_segments.py --ablation \
  --video-list data/htm_align/splits/pilot_10.txt
```

Key flags:

- `--predictions` — Directory containing `{videoId}_segments.json` files
- `--ablation` — Evaluate all mode directories and produce comparison table
- `--video-list` — Restrict to specific video IDs
- `--ground-truth` — GT directory (default: `data/htm_align/gt/`)

## Output Structure

```
results/htm_align/
├── predictions_refined/          (Row E predictions)
├── eval_e_n40/                   (scored 40: 0.598 / 0.475 / pred/GT 2.988)
├── ablation_e0c56a3/             (4 Oct 2026 four-setup run; not what --ablation reads)
├── predictions_vision_only/      (Row A, 10-video ablation)
├── predictions_vision_text/      (Row B, 10-video ablation)
├── predictions_heuristic/        (Row C, 10-video ablation)
├── predictions_gemini_grouped/   (Row D, 10-video ablation)
└── ablation_report.md            (A–E table on the 10-video pilot)
```

## Split Files

| File                                  | Description                                              |
| ------------------------------------- | -------------------------------------------------------- |
| `data/htm_align/splits/full_80.txt`   | All 80 HTM-Align videos                                  |
| `data/htm_align/splits/n30.txt`       | Earlier slice. Not a separate reported result.           |
| `data/htm_align/splits/extra_10.txt`  | The other part of `sample_40.txt`.                       |
| `data/htm_align/splits/sample_40.txt` | Scored list: `n30.txt` plus `extra_10.txt`. The draw was not recorded. |
| `data/htm_align/splits/pilot_10.txt`  | 10-video pilot for interim report                        |

## Prerequisites

1. Next.js dev server running (`npm run dev:web`)
2. Whisper transcription service running (`npm run dev:transcription`) — not needed for `vision-only` mode
3. `GEMINI_API_KEY` set in `apps/web/.env.local`
4. HTM-Align videos in `data/htm_align/videos/`
5. HTM-Align ground truth in `data/htm_align/gt/`
