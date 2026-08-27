# Production Pipeline

This documents the **original Flask production flow** and its **reimplementation equivalent**.

## Step-by-step (original)

### 1. Upload (`app.py`)

- Route: `POST /`
- Allowed extensions: `mp4`, `webm`, `ogg`, `mpg`, `mpeg`
- Max size: 100 MB (`MAX_CONTENT_LENGTH`)
- File saved to `static/uploads/{secure_filename}`
- If `.mpg`: convert to H.264/AAC `.mp4` via `ffmpeg-python` (`libx264`, `aac`)
- Session keys set: `video_filename`, `video_filepath`, `transcription_status`

### 2. Transcription (`video_transcriber.py`)

Runs **synchronously** during upload (blocks until complete).

1. `extract_audio(video)` — ffmpeg writes `{basename}.wav` next to video
2. `WhisperModel("medium").transcribe(wav, word_timestamps=True)`
3. Write `word_timestamps.txt` in same directory as video:

```
[1.23s -> 1.45s] hello
[1.45s -> 1.80s] world
```

4. Return path to `word_timestamps.txt`
5. Session: `transcription_status = 'completed'`, `transcription_file`

### 3. User triggers processing (`POST /process_video`)

Form field: `action=segments` or `action=summary`

Requires session transcription completed.

### 4a. Segments (`video_processor.generate_segments`)

1. Upload video to Gemini Files API; poll until `state == ACTIVE`
2. Model: `gemini-2.0-flash`
3. Prompt: segment instructional video into steps with Title, Timestamps, Description; JSON output
4. Config: `temperature=1`, `top_p=0.95`, `top_k=40`, `max_output_tokens=8192`, `response_mime_type=application/json`
5. Stream response, parse JSON array
6. For each segment: parse `Timestamps` as `MM:SS-MM:SS`, collect Whisper words where `start <= word.start <= end`
7. Add `Transcription` field (space-joined words)
8. Save `static/uploads/{video_name}_segments.json`

### 4b. Summary (`video_processor.generate_summary`)

Same upload/poll flow. Prompt requests: Title, Duration, MainPoints, Summary, Keywords. Saves `{video_name}_summary.json`. No Whisper merge.

### 5. UI rendering (`static/js/script.js`)

- **Segments:** HTML table with columns Title, Timestamps, Description, Transcription
- **Summary:** Title, Duration, Keywords list, MainPoints ordered list, Summary paragraph

## Reimplementation mapping

| Step | Original | New |
|------|----------|-----|
| Upload | `POST /` | `POST /api/upload` |
| Transcribe | In Flask process | `POST http://localhost:8001/transcribe` |
| Segments | `POST /process_video` | `POST /api/segments` body `{ videoId }` |
| Summary | `POST /process_video` | `POST /api/summary` body `{ videoId }` |
| Storage | `static/uploads/` | `storage/uploads/` |

## FFmpeg operations

| Operation | Command pattern | When |
|-----------|-----------------|------|
| Audio extract | video → WAV | Transcription |
| MPG transcode | mpg → mp4 H.264/AAC | Upload if extension is `.mpg` |

## Error handling (original)

- Missing file on upload: redirect to same page
- Transcription not complete: JSON `{ success: false, message: '...' }`
- Invalid action: JSON error
- Gemini JSON parse failure: `ValueError` propagated to client

## Performance characteristics

- Transcription time scales with video duration (CPU/GPU bound).
- Gemini upload + generation adds network latency; large videos wait on File API activation.
- Entire upload request blocked until Whisper finishes (no background job).
