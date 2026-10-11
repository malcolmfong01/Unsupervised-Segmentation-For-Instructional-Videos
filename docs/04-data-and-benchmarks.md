# Data and Benchmarks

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
