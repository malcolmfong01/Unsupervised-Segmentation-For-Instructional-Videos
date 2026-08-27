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
    ├── alan-wong-fyp-final-report.pdf
    ├── alan-wong-fyp-final-report.docx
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

## Runtime storage (reimplementation)

```
storage/uploads/
├── {video}.mp4
├── {video}.wav
├── word_timestamps.txt
├── {video_name}_segments.json
└── {video_name}_summary.json
```

Gitignored; not committed.

## Evaluation gap

The original project has **no automated evaluation script**. To benchmark:

1. Run segmentation on a benchmark video (convert mpg→mp4 if needed).
2. Compare segment boundaries to `ground-truths.txt` (temporal IoU or boundary F1).
3. Compare JSON structure to `reference/benchmark-results/*.json`.

Optional future script: `scripts/evaluate_segments.py`.

## Using benchmark videos

```bash
# Convert sample mpg to mp4 (requires ffmpeg)
ffmpeg -i data/benchmark-videos/coffee/coffee_0001.mpg -c:v libx264 -c:a aac storage/uploads/coffee_0001.mp4
```

Then upload via web UI or call APIs directly.
