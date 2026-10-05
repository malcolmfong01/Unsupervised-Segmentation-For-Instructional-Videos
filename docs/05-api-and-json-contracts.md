# API and JSON Contracts

## Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | Yes (segments/summary) | — | Google AI Studio API key |
| `TRANSCRIPTION_SERVICE_URL` | Yes (web app) | `http://localhost:8001` | FastAPI transcription service |
| `WHISPER_MODEL` | No | `distil-large-v3` | faster-whisper model (English) |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID |
| `GEMINI_TEMPERATURE` | No | `0.4` | Generation temperature (0–2) |
| `UPLOAD_MAX_MB` | No | `100` | Max upload size |
| `UPLOAD_DIR` | No | `storage/uploads` | Upload storage path (relative to repo root) |

## Next.js API routes

### `POST /api/upload`

**Request:** `multipart/form-data`, field `file` (video).

**Allowed types:** `video/mp4`, `video/webm`, `video/ogg`, `video/mpeg`, or extensions `.mp4`, `.webm`, `.ogg`, `.mpg`, `.mpeg`.

**Response (200):**

```json
{
  "success": true,
  "data": {
    "videoId": "my_video",
    "videoUrl": "/api/uploads/my_video.mp4",
    "mimeType": "video/mp4",
    "transcriptionStatus": "completed"
  }
}
```

**Errors:** 400 invalid file, 413 too large, 500 transcription failure.

### `GET /api/status`

Polled by the web UI (`useSystemStatus`: every 15s + on window focus).

**Response (200):**

```json
{
  "success": true,
  "data": {
    "transcription": {
      "ok": true,
      "url": "http://localhost:8001",
      "model": "distil-large-v3",
      "error": null
    },
    "gemini": {
      "ok": true,
      "model": "gemini-2.5-flash",
      "error": null
    },
    "ready": true
  }
}
```

### `POST /api/process`

**Request:** `application/json`

```json
{ "videoId": "my_video" }
```

Runs segments and summary in parallel after one Gemini upload. Used by the web UI **Generate results** button.

**Response (200):**

```json
{
  "success": true,
  "data": {
    "segments": [ { "Title": "...", "Timestamps": "0:00-0:30", "Description": "...", "Transcription": "..." } ],
    "summary": {
      "Title": "...",
      "Duration": "3:20",
      "MainPoints": ["..."],
      "Summary": "...",
      "Keywords": ["..."]
    }
  }
}
```

### Segments (`POST /api/segments`)

Standalone segment generation. Same segment array shape as `POST /api/process` → `data.segments`. Used by batch eval scripts.

**Request:** `application/json`

```json
{ "videoId": "my_video" }
```

**Response (200):**

```json
{
  "success": true,
  "data": [ { "Title": "...", "Timestamps": "0:00-0:30", "Description": "...", "Transcription": "..." } ]
}
```

### `POST /api/summary`

**Request:** `application/json`

```json
{ "videoId": "my_video" }
```

**Response (200):**

```json
{
  "success": true,
  "data": {
    "Title": "...",
    "Duration": "3:20",
    "MainPoints": ["..."],
    "Summary": "...",
    "Keywords": ["..."]
  }
}
```

### `GET /api/uploads/[filename]`

Serves uploaded video files for `<video src>` playback.

## Transcription service (FastAPI)

### `GET /health`

```json
{
  "status": "ok",
  "whisper_model": "distil-large-v3",
  "whisper_device": "cpu"
}
```

### `POST /transcribe`

**Request:** `application/json`

```json
{
  "video_path": "/absolute/path/to/video.mp4",
  "output_dir": "/absolute/path/to/storage/uploads"
}
```

**Response (200):**

```json
{
  "word_timestamps_file": "/absolute/path/to/word_timestamps.txt"
}
```

## Segment JSON schema

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `Title` | string | Yes | Step title |
| `Timestamps` | string | Yes | `MM:SS-MM:SS` inclusive range |
| `Description` | string | Yes | What happens in the step |
| `Transcription` | string | No* | Whisper words in range (*added by merge step) |

## Summary JSON schema

| Field | Type | Required |
|-------|------|----------|
| `Title` | string | Yes |
| `Duration` | string | Yes |
| `MainPoints` | string[] | Yes |
| `Summary` | string | Yes |
| `Keywords` | string[] | Yes |

## Word timestamps file format

One word per line:

```
[12.34s -> 12.56s] word
```

Regex: `\[(\d+\.\d+)s\s*->\s*(\d+\.\d+)s\]\s*(.+)`

## Gemini prompts

Defined in [`packages/shared/src/segmentation-config.ts`](../packages/shared/src/segmentation-config.ts) and [`packages/shared/src/prompts.ts`](../packages/shared/src/prompts.ts). Segmentation uses `segmentationPrompt(videoName, options)`.

### Segmentation

**Env:** `SEGMENTATION_PROFILE=instructional` (default) or `htm-align`. When instructional, `SEGMENT_GRANULARITY=balanced` (default) or `fine`. Set in `apps/web/.env.local`; `batch_segment.py` records the active profile in `predictions_refined/segmentation_profile.json`.

| Profile | Use | Prompt style |
|---------|-----|----------------|
| `instructional` | Web app, FYP demo | Contiguous learner steps (~15–45s) |
| `htm-align` | HTM-Align benchmark | Short speech phrases, gaps OK, Whisper transcript hint |

**Structure (instructional):**

1. Role — procedural / how-to decomposition for follow-along navigation.
2. **Always split (non-negotiable)** — never merge intro with tool location; loosen-on-ground with jacking; jacking with wheel removal; install with wrap-up tips; etc.
3. **Granularity** — `balanced`: one primary action per segment, ~30–45s max; `fine`: one physical action per segment, ~3–5 segments per minute.
4. Boundary heuristics — new tool, object focus change, narrator step transitions, safety checks, shot changes.
5. Timestamp rules — contiguous ranges from `0:00` to video end.
6. Few-shot example — tire-change clip with intro / locate tools / loosen on ground / jack as **separate** segments.
7. Self-check before JSON output.

**Output:** JSON object `{ "segments": [ { "Title", "Timestamps", "Description" }, ... ] }` (enforced by `SEGMENT_RESPONSE_JSON_SCHEMA` in `packages/shared/src/schemas.ts`).

### Summary

```
Create a comprehensive summary of this video titled '{video_name}'.
Include the following in your JSON response:
1. **Title** - A concise title for the video
2. **Duration** - The approximate duration of the video
3. **MainPoints** - An array of the key points covered
4. **Summary** - A paragraph summarizing the content
5. **Keywords** - An array of relevant keywords
Output the result in a structured JSON format.
```

## Gemini generation config

```json
{
  "temperature": 0.4,
  "topP": 0.95,
  "topK": 40,
  "maxOutputTokens": 8192,
  "responseMimeType": "application/json"
}
```

(`temperature` configurable via `GEMINI_TEMPERATURE`; default in app is lower for steadier JSON.)

## Transcription merge algorithm

For each segment with `Timestamps` = `"start-end"`:

1. Parse `start`, `end` as seconds (`MM:SS` → `minutes * 60 + seconds`).
2. Include word if `start <= word.start <= end`.
3. Join words with spaces into `Transcription`.

Implemented in `packages/shared/src/transcription.ts`.
