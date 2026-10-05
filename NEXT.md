# FYP evaluation roadmap

This document captures the planned evaluation work: where the project stands, what to build next, and how to compare against published baselines without re-implementing them.

**Status (15 Sep 2026):** Pipeline **E** is `n30.txt`: **n=30, R@1 0.654, [IoU@0.5](mailto:IoU@0.5) 0.537**, pred/GT 2.58 (`eval_e_n30/`). That 30 is a random 30 from the HTM-Align dataset. `sample_40.txt` is those 30 plus 10 additional videos (`eval_e_n40/`). Paper comparison: results/htm_align/comparison.md. Throwaway NSVA/TAN/CLIP-CP re-runs were deleted; cite published tables only.

**Ablation pipeline ready (28 Aug 2026).** 5-mode ablation implemented: `vision-only` (A), `vision-text` (B), `heuristic` (C), `gemini-grouped` (D), `full-refined` (E). Batch script supports `--mode` flag. Pilot split: `data/htm_align/splits/pilot_10.txt`. Next step: run all 5 modes on pilot, generate ablation table with `evaluate_segments.py --ablation`. Using paid Gemini API key ($15 budget cap). See [docs/08-evaluation-pipeline.md](docs/08-evaluation-pipeline.md).

---

## Where you are today

```text
[1. Working system]  ──done──▶  [2. Evaluation setup]  ──next──▶  [3. Results + write-up]
```

| Layer                | Status  | Notes                                                                            |
| -------------------- | ------- | -------------------------------------------------------------------------------- |
| **Working system**   | Done    | Next.js app, Whisper transcription, Gemini segments/summary, prompts, UI         |
| **Evaluation setup** | Done    | `evaluate_segments.py`, `batch_segment.py`, Tier A manifest, HTM-Align GT        |
| **Results + report** | Partial | Tier A batch + HTM-Align smoke test; full 80-video run pending prof confirmation |

**You are between layers 2 and 3.** The eval harness exists; remaining work is full benchmark runs and the comparison write-up.

### Checklist

| Item                                                                                         | Done?                                                       |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Upload → transcribe → segment workflow                                                       | Yes                                                         |
| Web UI                                                                                       | Yes                                                         |
| Benchmark videos on disk (`data/benchmark-videos/`, ~149)                                    | Yes                                                         |
| Saved example outputs (10 videos)                                                            | Yes                                                         |
| Manual eval spreadsheet (`legacy/reference/benchmark-results/results-and-benchmarking.xlsx`) | Yes (archive)                                               |
| Automated eval script                                                                        | **Yes** (`scripts/eval/evaluate_segments.py`)               |
| Ground truth beyond 1 coffee video                                                           | **Partial** (Tier A counts in manifest; HTM-Align GT wired) |
| R@1 / temporal IoU metrics                                                                   | **Yes**                                                     |
| HTM-Align / CrossTask datasets                                                               | **GT yes** (videos: download scripts provided)              |
| Baseline paper reproduced                                                                    | **No** (not required — see below)                           |

---

## Goal: better than published baseline

### Do you need to implement the baseline?

**No.** For a fair SOTA comparison you do **not** need to re-implement Mavroudi (or run Brandon/Alan’s code). Use **published numbers** from the baseline paper’s tables.

Your prof’s email supports this: if your own method is ready, you don’t need Brandon’s or Alan’s codes — that refers to student implementations, not ignoring the paper.

### What you cannot skip

To claim **“better than SOTA”** you still need:

1. **Same dataset** — e.g. HTM-Align test split (CrossTask later if required).
2. **Same metric** — e.g. **Avg@R1** as in Tables 2/3; temporal **IoU** @ 0.1 / 0.3 / 0.5 as in Table 4.
3. **Your method on that dataset** — run your pipeline, save predictions, score with your eval script.
4. **A comparison table** — baseline row from the paper, your row from your runs.

Example:

| Method                   | HTM-Align Avg@R1 | Source        |
| ------------------------ | ---------------- | ------------- |
| Mavroudi et al.          | X.XX             | Paper Table 2 |
| Yours (Gemini + Whisper) | Y.YY             | This work     |

### When you might need to re-run the baseline

Only if:

- The paper’s split or preprocessing is unclear and you can’t match it.
- Reported numbers are on a different subset than yours.
- The metric definition in the paper differs from your prof’s email (resolve which wins).

Otherwise: _“We compare against published results under the same protocol; we did not re-run the baseline.”_

### Honesty about your method

Your system is **Gemini multimodal + Whisper**, not a classical unsupervised audio/visual baseline. You can compare on R@1 / IoU, but frame the claim accurately:

- **Valid:** “Higher step localization on HTM-Align under metric M.”
- **Invalid:** “Improved unsupervised segmentation without external models” (unless that is actually your method class).

---

## Prof’s evaluation requirements (summary)

Work **HTM-Align first**, then CrossTask / IoU subsets as discussed.

### Evaluation 1 — HTM-Align, R@1 (step localization)

- Focus on **step localization** (Tables 2 & 3 style).
- **R@1:** For each ground-truth step with boundary `[gt_start, gt_end]`, if a predicted step’s **start** falls inside that interval → score **1**, else **0**.
- **Per video:** average over all GT steps.
- **Dataset score:** average over videos (prof mentions 30-video subset; HTM-Align has 80 videos — confirm split with prof).

### Evaluation 2 — CrossTask

- Similar to Evaluation 1.
- Large dataset (~18 tasks, ~1850 videos). Defer until HTM-Align pipeline works.

### Evaluation 3 — Temporal IoU (CrossTask, Table 4 style)

- Match predicted and GT segment boundaries.
- **IoU** = intersection duration / union duration.
- Correct if IoU > threshold (0.5 standard; also report 0.1 and 0.3).
- Per-step binary score → average; **R@50** on a top-50 video subset (confirm definition with prof).

---

## Metrics reference

| Metric                             | Use                   | Notes                                      |
| ---------------------------------- | --------------------- | ------------------------------------------ |
| **R@1 (start-in-GT)**              | Primary for HTM-Align | Prof Eval 1; matches email definition      |
| **Avg@R1**                         | Paper comparison      | Implement exactly as baseline Tables 2/3   |
| **Temporal IoU @ 0.1 / 0.3 / 0.5** | Secondary / Table 4   | Stronger than start-only R@1               |
| **Segment count accuracy**         | Supplementary only    | Alan’s legacy metric; not sufficient alone |
| **Latency / cost**                 | Optional              | Practical advantage of your pipeline       |

### Matching predicted ↔ ground truth (for IoU)

1. Parse Gemini `Timestamps` (`"0:44-1:17"`) → seconds.
2. Match pred/GT segments (Hungarian matching on IoU matrix is standard).
3. Handle unequal segment counts (unmatched GT → 0).

---

## Alan’s legacy eval (what you already have)

Alan’s production pipeline (Flask + Gemini + Whisper) matches yours in spirit. **Legacy has no automated eval script either.**

His approach (`legacy/reference/benchmark-results/results-and-benchmarking.xlsx`):

1. **10 videos** (2 per domain: tire, coffee, CPR, jump-car, repot).
2. Manually list expected steps per video.
3. Run Gemini, count generated segments.
4. **Accuracy** ≈ `1 − |#manual − #generated| / #manual`.

This is useful as a **quick FYP-style sanity check**, not as a substitute for HTM-Align R@1 / IoU if the goal is a conference-quality SOTA claim.

Your local **Alayrac-style** dataset (`data/benchmark-videos/`, ~149 `.mpg`) is supplementary. Public GT exists at [jalayrac/instructionVideos](https://github.com/jalayrac/instructionVideos) (`VISION_data.zip`) but is not wired into this repo yet.

---

## Recommended phases

### Phase 0 — Lock protocol (1–2 weeks)

- [ ] Confirm baseline paper with prof (Mavroudi or other).
- [x] Download **HTM-Align** annotations (`data/htm_align/`).
- [ ] Write down exact **Avg@R1** definition from paper Tables 2/3.
- [ ] Confirm HTM-Align subset: 30 vs 80 videos.
- [ ] Ask prof: citing published baseline numbers without re-implementation — OK for Phase I?

### Phase 1 — Eval harness (critical)

- [x] `scripts/eval/evaluate_segments.py` — pred JSON + GT → R@1, IoU, per-video CSV, aggregate summary.
- [x] `scripts/eval/batch_segment.py` — batch run `/api/segments` on a video list (skip summary for eval).
- [x] Standard GT JSON format: `[{ "start": 0, "end": 43, "label": "Introduction" }, ...]`.

For segment-only testing during benchmarks:

```bash
curl -X POST http://localhost:3000/api/segments \
  -H "Content-Type: application/json" \
  -d '{"videoId":"YOUR_VIDEO_ID"}'
```

### Phase 2 — HTM-Align runs

- [x] Batch transcribe + segment HTM-Align test videos (smoke test: 2 videos).
- [x] Run eval script → **your Avg@R1** (smoke test in `results/htm_align/summary.json`).
- [ ] Table: paper baseline vs yours (fill `results/htm_align/comparison.md` after prof confirms baseline).

### Phase 3 — Stretch

- [x] CrossTask GT converter (`scripts/eval/convert_crosstask_gt.py`).
- [ ] IoU @ 0.1 / 0.3 / 0.5 on full CrossTask / R@50 subset.
- [ ] Optional: Alayrac `.mat` GT for in-domain instructional analysis (separate table).

---

## Two-tier eval strategy

**Tier A — FYP-friendly (Alan lineage)**

- 10 videos from existing spreadsheet.
- Segment count accuracy + qualitative step review.
- Fast to ship; good interim milestone.

**Tier B — SOTA claim (prof email)**

- HTM-Align (+ CrossTask subset later).
- R@1 / Avg@R1 + temporal IoU.
- Compare to published baseline tables.

Tier A can be done first; Tier B uses the same eval script with stronger metrics.

---

## Suggested timeline

| Week | Focus                                                                |
| ---- | -------------------------------------------------------------------- |
| 1–2  | Pick baseline paper; download HTM-Align; document metric definitions |
| 3–4  | Implement `evaluate_segments.py` + batch runner                      |
| 5    | Sanity-check metrics on 1–2 videos manually                          |
| 6–7  | Batch-run your pipeline on HTM-Align (30 videos first)               |
| 8    | Results table vs paper; error analysis                               |
| 9+   | CrossTask subset / IoU R@50 / Alayrac supplementary                  |

---

## Deliverables

1. `scripts/eval/evaluate_segments.py` — metrics from predictions + GT.
2. `scripts/eval/batch_segment.py` — batch inference.
3. `results/htm_align/` — predictions, `metrics.csv`, `summary.json`.
4. **Report tables** — baseline (paper) vs yours on HTM-Align.
5. **Error analysis** — failure modes (too many segments, start offset, merged steps).

---

## Questions for prof (next meeting)

1. Which paper is the official baseline (Mavroudi or other)?
2. HTM-Align: **30 or 80** videos for the first R@1 average?
3. Exact **Avg@R1** — start-only (email) or paper’s full definition?
4. Matching rule when `#predicted ≠ #GT`?
5. **R@50** — 50 videos or something else?
6. Is **Gemini + Whisper** acceptable as “your method” for the research claim?
7. Can **CrossTask** be a subset for the FYP deadline?

---

## Bottom line

- **Pipeline:** done enough to evaluate.
- **Next milestone:** eval script + HTM-Align GT + batch runs — not another model tweak.
- **Baseline:** cite paper numbers; don’t re-implement unless protocol is ambiguous.
- **SOTA claim:** requires your scores on the **same dataset and metrics** as the baseline table, not your local 10-video count accuracy alone.
