# HTM-Align evaluation data

Annotations and splits for Tier B evaluation.

## Layout

```
data/htm_align/
├── htm_align.json          # Raw Oxford annotations (80 videos)
├── gt/                     # Per-video GT JSON (alignable sentences only)
├── splits/
│   ├── full_80.txt         # All video IDs
│   ├── subset_30.txt       # Placeholder until prof confirms subset
│   └── smoke_test.txt      # 2-video smoke test list
└── videos/                 # Downloaded MP4s (gitignored)
```

## Setup

```bash
python3 scripts/eval/convert_htm_align_gt.py
python3 scripts/eval/download_htm_align_videos.py --limit 2   # smoke test
python3 scripts/eval/download_htm_align_videos.py             # all 80 (slow)
```

## GT format

Each `gt/{video_id}.json` entry:

```json
{ "start": 10.739, "end": 17.535, "label": "add extra virgin olive oil and garlic" }
```

Only alignable sentences (`alignable == 1` in the raw JSON) are included.
