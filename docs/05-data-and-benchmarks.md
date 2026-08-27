# Data and Benchmarks

## Benchmark videos (`data/benchmark-videos/`)

Benchmark instructional videos for five task domains. Files are primarily `.mpg` (MPEG-1/2 program stream). Large `.mpg` files are **gitignored**; see `data/benchmark-videos/README.md`.

```
data/benchmark-videos/
├── ground-truths.txt      # Manual segment boundaries (Making Coffee)
├── making-coffee.mp4      # Demo video referenced in ground truths
├── coffee/                # coffee_0001.mpg … coffee_0030.mpg
├── cpr/                   # CPR instructional videos
├── jump-car/              # Jump-start battery videos
├── change-tire/           # Tire change videos
└── repot/                 # Repotting videos (~29 files)
```

**Total:** ~149 videos.

### Ground truth format (`ground-truths.txt`)

Two annotation styles for the same “Making Coffee” video:

1. **Visual changes** — Boundaries based on camera/scene cuts
2. **Actual content** — Boundaries based on instructional steps (preferred for evaluation)

Example (content-based):

```
0:00-0:43 - Introduction
0:44-1:17 - Talk about Expresso
1:18-1:32 - Grinding the coffee
...
```

Timestamps use `MM:SS` ranges with human-readable labels.

## Reference materials (`reference/`)

```
reference/
├── screenshots/                    # UI and method figures (14 images)
├── benchmark-results/
│   ├── results-and-benchmarking.xlsx
│   └── *_segments.json             # 10 saved Gemini+Whisper outputs
└── submission/
    ├── fyp-final-report.pdf
    ├── fyp-final-report.docx
    └── fyp-demo-video.mp4
```

### Benchmark segment JSON files

Reference outputs for comparison (not loaded by app at runtime):

| File | Domain |
|------|--------|
| `coffee_0003_segments.json`, `coffee_0004_segments.json` | Coffee |
| `changing_tire_0001_segments.json`, `changing_tire_0002_segments.json` | Tire |
| `cpr_0005_segments.json`, `cpr_0006_segments.json` | CPR |
| `jump_car_0007_segments.json`, `jump_car_0008_segments.json` | Jump car |
| `repot_0009_segments.json`, `repot_0010_segments.json` | Repot |

## Segment JSON schema (benchmark example)

```json
[
  {
    "Title": "Fill bottom with water and slip in middle portion",
    "Timestamps": "0:00-0:07",
    "Description": "Fill the bottom portion...",
    "Transcription": "Okay, so as you see here..."
  }
]
```

- `Timestamps`: always `START-END` with `MM:SS` (minutes may be multi-digit for long videos)
- `Transcription`: optional in raw Gemini output; present after Whisper merge

## Runtime storage

```
storage/uploads/
├── {video}.mp4
├── {video}.wav
├── word_timestamps.txt
├── {video_name}_segments.json
└── {video_name}_summary.json
```

Gitignored; not committed.

## Evaluation

Scripts: `scripts/eval/evaluate_segments.py`, `scripts/eval/batch_segment.py`.

### HTM-Align layout

See [data/htm_align/README.md](../data/htm_align/README.md). Default eval split: `splits/sample_30_seed42.txt` (30 videos, seed 42).

```bash
python3 scripts/eval/batch_segment.py
python3 scripts/eval/evaluate_segments.py
```

### Ground truth JSON format

```json
[{ "start": 44, "end": 77, "label": "Talk about Expresso" }]
```

Times are in **seconds**. Predictions use the segment schema (`Timestamps: "0:44-1:17"`).

### Metrics

| Metric | Description |
|--------|-------------|
| R@1 | Fraction of GT steps with a predicted start inside the GT interval |
| mIoU | Mean best-match temporal IoU per GT step |
| IoU @ 0.1 / 0.3 / 0.5 | Fraction of GT steps with best-match IoU above threshold |

Outputs: `results/{tier}/metrics.csv`, `summary.json`, `report.md`.

Random sampling (default `--sample-size 10`, `--seed 42`):

```bash
python3 scripts/eval/evaluate_segments.py \
  --predictions results/htm_align/predictions \
  --ground-truth data/htm_align/gt \
  --video-list data/htm_align/splits/full_80.txt \
  --sample-size 10 \
  --output results/htm_align
```

Use `--sample-size 0` to score every eligible video.

## Using benchmark videos

```bash
# macOS Homebrew ffmpeg recommended; Anaconda ffmpeg uses VideoToolbox fallback in scripts/eval/batch_segment.py
ffmpeg -i data/benchmark-videos/coffee/coffee_0001.mpg -c:v h264_videotoolbox -c:a aac storage/uploads/coffee_0001.mp4
```

Then upload via web UI or call APIs directly.
