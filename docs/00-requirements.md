# FYP requirements

Late-stage working spec. The product and the HTM-Align scorer are in scope. Early-email extras (reproduce a paper, Brandon/Alan code, CrossTask 1850, hunt the five PDFs) are **out of scope** unless the supervisor asks again.

**Last updated:** 15 Sep 2026

---

## In scope

### Product

End-to-end chapterer, already the Next.js app:

1. User inputs a video.
2. System outputs **all** action sequences.
3. Each sequence has a **start and an end** (not a single timestamp).
4. User **clicks** a sequence and the player shows that span.

JSON contract: `Title` + `Timestamps` (`M:SS-M:SS`). Optional description / transcription.

This is **one-video chapter discovery**. It is not “given a narration sentence, find a time.”

### Evaluation (HTM-Align only for now)

Script: `scripts/eval/evaluate_segments.py`. Data split: `data/htm_align/splits/sample_40.txt` (40 videos; the draw was not recorded). Unweighted means: start-in-interval 0.598, IoU@0.5 0.475, pred/GT 2.988.

| Metric                                    | Definition                                                                                                   | Role                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **R@1**                                   | For each GT interval, 1 if **any predicted start** lies inside it. Mean over GT steps, then mean over videos | Supervisor Eval 1                            |
| **[IoU@0.5](mailto:IoU@0.5)**             | After Hungarian pred↔GT match, fraction of GT with IoU > 0.5                                                 | Closest to supervisor Eval 3 on this dataset |
| **[IoU@0.1](mailto:IoU@0.1) / 0.3, mIoU** | Same matching                                                                                                | Report alongside [IoU@0.5](mailto:IoU@0.5)   |

A valid method must emit **intervals** (start and end). R@1 only inspects starts; [IoU@0.5](mailto:IoU@0.5) is what checks the ends the product actually uses.

### Honesty

Extra predicted starts raise R@1. Phrase dumps (Run 1 C, unmerged Whisper, all-ASR NSVA) are **not** chapterers. Prefer pred/GT near **2 or below**.

---

## Out of scope (late FYP)

Do not spend remaining time on:

- Reproducing Mavroudi / TAN / NSVA training
- Running Brandon’s or Alan’s codebases
- CrossTask (18 tasks, ~1850 videos) or “R@50”
- Identifying the five attachment PDFs
- SAM / object masks
- Grounding-only models as the **app** backend (they need a sentence list and do not invent chapters)

Citing **published** HTM-Align table numbers next to our 30-video scores is enough for the report.

---

## Filter for methods

Keep a method only if **all** of these hold:

| Gate      | Pass                                    | Fail                                                |
| --------- | --------------------------------------- | --------------------------------------------------- |
| Input     | Video only (ASR from the video is OK)   | Needs GT sentences / wikiHow steps at test time     |
| Output    | Ordered chapters with start **and** end | Point timestamp, mask, or alignment path            |
| UI        | Maps to `{Title, Timestamps}`           | Cannot click-to-seek                                |
| Density   | Chapter-scale (pred/GT ≲ 2)             | Phrase dump                                         |
| Time left | Fits this repo / Mac or existing API    | Needs CUDA InternVideo, Llama-8B train, 1850 videos |

---

## Method reanalysis (against this spec)

### Keep

**1. Pipeline E (**`full-refined`**) — primary**  
Whisper phrases → Gemini group + titles → `refineBoundaries`. Already the app. Score: **n=40, start-in-interval 0.598, mIoU 0.462, IoU@0.5 0.475, pred/GT 2.988** (`results/htm_align/eval_e_n40/`).

**2. Production C (**`heuristic`**) — Gemini fallback**  
Already in `/api/segments?mode=heuristic`. Pilot n=10, R@1 0.495, [IoU@0.5](mailto:IoU@0.5) 0.280. Honest ASR chapterer when grouping API fails. Not the headline method.

### Drop (fail the filter)

| Method                                        | Why it fails this spec                                     |
| --------------------------------------------- | ---------------------------------------------------------- |
| NSVA / TAN / VINA as the system               | Grounding: need a sentence list; not a clickable chapterer |
| Local CLIP-CP / Drop-DTW / StepFormer re-runs | Throwaway bakeoff; deleted from `experiments/`             |
| SAM / SAM 2 / SAM 3                           | Spatial masks, no chapter list                             |
| Chapter-Llama / Scene-VLM                     | Real chapterers on paper; no GPU integration left          |
| Unmerged Whisper dump                         | Extra starts inflate R@1; invalid chapterer                |

---

## What to do with remaining time

1. Put **start-in-interval 0.598 + IoU@0.5 0.475** (n=40) in the report.
2. Keep C as fallback in the app; do not retune coalesce to chase R@1.
3. In the write-up: compare to **published** VINA/TAN numbers with the task caveat (grounding vs chaptering, 80 vs 40). Do not re-implement them.

---

## Archived supervisor email (historical)

Kept so we do not lose it. **Not a work queue.**

> Further to our meeting today, these 2 attached papers use audio in addition to the 3 I sent earlier. You can also look up new papers using Gen AI. Choose 1 as the baseline to reproduce as Phase I of your FYP. If you are able to come up with something better than the baseline paper, we can write a conference paper.
>
> Taking Mavroudi as the baseline paper for example, you can go through with the focus on the dataset used and the metric. In order for a fair comparison with the baseline paper, you must use the same dataset and the metric. The paper uses Cross Task and HTM-Align datasets and metrics like Avg@R1 as per Tables 2 and 3. Then we can compare fairly should we be able to write a paper.
>
> You can run Brandon’s or Alan’s codes first to perform the following evaluation, followed by your own. If you can come up with your own fast, then don’t need to evaluate the 2 datasets using Brandon’s or Alan’s codes.
>
> Evaluation 1: HTM-Align … start in GT … average over 30 videos … 80 videos in the set.
> Evaluation 2: CrossTask … discuss further.
> Evaluation 3: IoU > 0.5 (also 0.1, 0.3) … R@50 … discuss further.
> Part 2 Alan’s codes. Part 3 your own + Brandon/Alan YouTube videos.

The product paragraph and Eval 1 / [IoU@0.5](mailto:IoU@0.5) are what we kept. The rest is archived.
