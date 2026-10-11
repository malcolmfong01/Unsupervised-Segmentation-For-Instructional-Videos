# Production Pipeline

End-to-end flow: **upload → transcribe → generate segments + summary**.

## 1. Upload (`POST /api/upload`)

- Allowed extensions: `mp4`, `webm`, `ogg`, `mpg`, `mpeg`
- Max size: 100 MB
- File saved under `storage/uploads/` with a sanitized filename
- If `.mpg` / `.mpeg`: transcode to H.264/AAC `.mp4` (VideoToolbox, OpenH264, or libx264 depending on FFmpeg build)
- Calls the transcription service synchronously before returning
- Response: `{ videoId, videoUrl, mimeType, transcriptionStatus: "completed" }`

## 2. Transcription (`services/transcription`)

Triggered by the upload route via `POST http://localhost:8001/transcribe`.

1. FFmpeg extracts `{basename}.wav` next to the video
2. `faster-whisper` transcribes with word-level timestamps (default: `distil-large-v3`)
3. Writes `word_timestamps.txt`:

```
[1.23s -> 1.45s] hello
[1.45s -> 1.80s] world
```

## 3. Process (`POST /api/process`) — `/lab` live UI

The homepage is a recorded pipeline E exhibit and does not call this route. Live generate lives at `/lab`.

Body: `{ "videoId": "..." }`

Used by the **Generate results** button. Runs segments and summary in parallel after a single Gemini video upload:

1. Resolve video path and `word_timestamps.txt` under `storage/uploads/`
2. Upload video to Gemini Files API; poll until active
3. Model: `GEMINI_MODEL` (default `gemini-2.5-flash`)
4. Parallel Gemini calls: segmentation prompt + summary prompt
5. Parse responses; merge Whisper words into each segment’s `Transcription` field
6. Save `{videoId}_segments.json` and `{videoId}_summary.json`
7. Return `{ segments, summary }` to the client

## 4. Segments (`POST /api/segments`) — standalone / eval

Body: `{ "videoId": "..." }`

Same segmentation flow as step 3, but segment-only. Saves `{videoId}_segments.json` and returns the segment array. Used by the batch eval script (`scripts/eval/batch_segment.py`).

## 5. Summary (`POST /api/summary`) — standalone

Body: `{ "videoId": "..." }`

Summary-only Gemini flow (Title, Duration, MainPoints, Summary, Keywords). Saves `{videoId}_summary.json`. No Whisper merge.

## 6. Status (`GET /api/status`)

Polled by `useSystemStatus` (15s interval + refetch on window focus). Checks transcription service health and whether `GEMINI_API_KEY` is set. Drives the **System Status** panel and enables/disables **Generate results**.

## 7. UI

- **Status:** `SystemStatus` — transcription + Gemini readiness
- **Upload:** `UploadForm` → shows video player when complete
- **Results:** `VideoProcessor` → **Generate results** → tabs for `SegmentTable` and `SummaryCard`

## FFmpeg operations

| Operation | When |
|-----------|------|
| Audio extract (video → WAV) | Transcription |
| MPG transcode (mpg → mp4) | Upload when extension is `.mpg` / `.mpeg` |

## Error handling

- Missing file on upload: `400` with message
- Transcription service down: upload fails with connection error
- Missing `GEMINI_API_KEY`: process/segments/summary return `500` with clear message
- Invalid Gemini JSON: parse error; raw response may be saved as `{videoId}_segments_raw.txt`

## Performance

- Transcription time scales with video duration (CPU/GPU bound).
- `/api/process` uploads the video to Gemini once and runs segment + summary generation in parallel (faster than two sequential UI calls).
- Upload request blocks until Whisper finishes (no background queue).
