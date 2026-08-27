# CrossTask evaluation data (stretch)

Ground truth converted from the official [CrossTask release](https://www.di.ens.fr/~dzhukov/crosstask/crosstask_release.zip).

## Setup

```bash
python3 scripts/eval/convert_crosstask_gt.py
```

This produces `data/crosstask/gt/{task_id}_{youtube_id}.json` (2750 annotated videos).

## Evaluate (after downloading videos and batch predictions)

```bash
python3 scripts/eval/evaluate_segments.py \
  --predictions results/crosstask/predictions \
  --ground-truth data/crosstask/gt \
  --video-list data/crosstask/splits/r50_subset.txt \
  --mode full \
  --output results/crosstask
```

Video download is not automated in this repo (many YouTube links may be dead; see the CrossTask `missing_videos` archive).
