# HTM-Align evaluation data

Ground truth and video splits for HTM-Align benchmarking.

## Layout

```
data/htm_align/
├── htm_align.json          # Raw Oxford annotations (80 videos)
├── gt/                     # Per-video GT JSON (alignable sentences only)
├── splits/
│   ├── full_80.txt         # All 80 video IDs
│   ├── n30.txt             # Earlier slice inside sample_40; not a separate result
│   ├── extra_10.txt        # The other part of sample_40
│   ├── sample_40.txt       # Scored list. The draw was not recorded
│   └── pilot_10.txt        # 10-video ablation pilot
└── videos/                 # Downloaded MP4s (gitignored)
```

## Setup

```bash
python3 scripts/eval/convert_htm_align_gt.py
python3 scripts/eval/download_htm_align_videos.py \
  --video-list data/htm_align/splits/n30.txt
```

## GT format

Each `gt/{video_id}.json` entry:

```json
{
  "start": 10.739,
  "end": 17.535,
  "label": "add extra virgin olive oil and garlic"
}
```

Only alignable sentences (`alignable == 1` in the raw JSON) are included.
