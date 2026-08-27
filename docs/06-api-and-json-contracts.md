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
  "videoId": "my_video",
  "videoUrl": "/api/uploads/my_video.mp4",
  "transcriptionStatus": "completed",
  "wordTimestampsPath": "storage/uploads/word_timestamps.txt"
}
```

**Errors:** 400 invalid file, 413 too large, 500 transcription failure.

### `POST /api/segments`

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
{ "status": "ok" }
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

## Gemini prompts (parity with original)

### Segmentation

```
Given this instructional video titled '{video_name}',
segment it into logical instructional steps. For each segment, provide:
1. **Title**
2. **Timestamps**
3. **Description**
Output the result in a structured JSON format.
```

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

(`temperature` configurable via `GEMINI_TEMPERATURE`; original FYP used `1`.)

## Transcription merge algorithm

For each segment with `Timestamps` = `"start-end"`:

1. Parse `start`, `end` as seconds (`MM:SS` → `minutes * 60 + seconds`).
2. Include word if `start <= word.start <= end`.
3. Join words with spaces into `Transcription`.

Same logic as `matchwords.py` / `video_processor.py`.
