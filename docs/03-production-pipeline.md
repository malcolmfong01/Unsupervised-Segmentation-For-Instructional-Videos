# Production Pipeline

End-to-end flow: **upload → transcribe → segments or summary**.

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

## 3. Segments (`POST /api/segments`)

Body: `{ "videoId": "..." }`

1. Resolve video path and `word_timestamps.txt` under `storage/uploads/`
2. Upload video to Gemini Files API; poll until active
3. Model: `GEMINI_MODEL` (default `gemini-2.5-flash`)
4. Segmentation prompt → JSON array of steps (Title, Timestamps, Description)
5. Parse response; merge Whisper words into each segment’s `Transcription` field
6. Save `{videoId}_segments.json` and return segments to the client

## 4. Summary (`POST /api/summary`)

Body: `{ "videoId": "..." }`

Same Gemini upload flow with the summary prompt (Title, Duration, MainPoints, Summary, Keywords). Saves `{videoId}_summary.json`. No Whisper merge.

## 5. UI

- **Upload:** `UploadForm` → shows video player when complete
- **Segments:** `VideoProcessor` → table via `SegmentTable`
- **Summary:** `SummaryCard` with title, duration, keywords, main points, paragraph

## FFmpeg operations

| Operation | When |
|-----------|------|
| Audio extract (video → WAV) | Transcription |
| MPG transcode (mpg → mp4) | Upload when extension is `.mpg` / `.mpeg` |

## Error handling

- Missing file on upload: `400` with message
- Transcription service down: upload fails with connection error
- Missing `GEMINI_API_KEY`: segments/summary return `500` with clear message
- Invalid Gemini JSON: parse error; raw response may be saved as `{videoId}_segments_raw.txt`

## Performance

- Transcription time scales with video duration (CPU/GPU bound).
- Gemini upload and generation add network latency; large files wait on File API activation.
- Upload request blocks until Whisper finishes (no background queue).
