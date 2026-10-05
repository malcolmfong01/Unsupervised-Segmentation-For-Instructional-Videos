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

Alan’s July 2025 10-video kit (Flask screenshots, count-accuracy xlsx, old report) is in gitignored `legacy/reference/`. It is not loaded at runtime.

## Segment JSON schema (product / eval predictions)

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

See [08-evaluation-pipeline.md](08-evaluation-pipeline.md) for metrics, ablation modes, scripts, and output structure. See [09-experiment-log.md](09-experiment-log.md) for results.

### HTM-Align ground truth format

```json
[{ "start": 44, "end": 77, "label": "Talk about Expresso" }]
```

Times are in **seconds**. Predictions use the segment schema (`Timestamps: "0:44-1:17"`).

See [data/htm_align/README.md](../data/htm_align/README.md) for layout and splits.
