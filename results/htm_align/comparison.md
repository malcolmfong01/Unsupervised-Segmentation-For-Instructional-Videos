# Tier B comparison table (HTM-Align)

Fill in the baseline row after confirming the official paper with your professor.

| Method | HTM-Align Avg@R1 | IoU@0.5 | Source |
|--------|------------------|---------|--------|
| Mavroudi et al. (TBD) | TBD | TBD | Paper Table 2/3 |
| Gemini + Whisper (smoke test, 2 videos) | 0.223 | 0.101 | `results/htm_align/summary.json` |
| Gemini + Whisper (full run) | _pending_ | _pending_ | Run on `splits/full_80.txt` |

## Generate your row

```bash
# After batch predictions exist under results/htm_align/predictions/
python3 scripts/eval/evaluate_segments.py \
  --predictions results/htm_align/predictions \
  --ground-truth data/htm_align/gt \
  --video-list data/htm_align/splits/full_80.txt \
  --mode full \
  --output results/htm_align
```

Use `--video-list data/htm_align/splits/subset_30.txt` once the 30-video subset is confirmed.

## Smoke test results

See `results/htm_align/batch_smoke.log` and `results/htm_align/summary.json` after running on `splits/smoke_test.txt`.
