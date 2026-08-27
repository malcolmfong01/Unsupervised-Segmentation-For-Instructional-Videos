# Architecture

## Two parallel pipelines

The original FYP contains **production** and **research** paths. Only production was connected to the web application.

```mermaid
flowchart TB
  subgraph production [Production - Web App]
    U[User upload] --> T[Transcription]
    T --> G[Gemini segments/summary]
    G --> UI[Browser UI]
  end

  subgraph research [Research - legacy dev-space offline]
    V[Video file] --> F[1 FPS frames]
    F --> R[ResNet50 features]
    R --> K[KMeans clustering]
    V --> P[PySceneDetect]
    F --> B[BLIP captions]
  end
```

## Original production architecture (Flask)

```mermaid
sequenceDiagram
  participant Browser
  participant Flask as app.py
  participant Whisper as video_transcriber
  participant Gemini as video_processor

  Browser->>Flask: POST / upload video
  Flask->>Flask: Save static/uploads/
  Flask->>Whisper: transcribe_video()
  Whisper->>Whisper: ffmpeg to WAV
  Whisper->>Whisper: faster-whisper medium
  Whisper-->>Flask: word_timestamps.txt
  Flask-->>Browser: HTML + video player

  Browser->>Flask: POST /process_video action=segments
  Flask->>Gemini: generate_segments()
  Gemini->>Gemini: Upload to Files API
  Gemini->>Gemini: gemini-2.0-flash stream JSON
  Gemini->>Gemini: Merge Whisper words
  Gemini-->>Flask: *_segments.json
  Flask-->>Browser: JSON response
```

## New architecture (reimplementation)

```mermaid
flowchart TB
  subgraph web [apps/web - Next.js]
    Page[Upload page]
    API_up["POST /api/upload"]
    API_seg["POST /api/segments"]
    API_sum["POST /api/summary"]
  end

  subgraph trans [services/transcription - FastAPI]
    FF[FFmpeg]
    W[faster-whisper]
  end

  subgraph external [External APIs]
    Gemini[Gemini File API]
  end

  Page --> API_up
  API_up --> FF
  API_up --> trans
  trans --> Storage[(storage/uploads)]
  API_seg --> Gemini
  API_sum --> Gemini
  API_seg --> Storage
```

## Component responsibilities

| Component | Responsibility |
|-----------|----------------|
| `apps/web` | UI, upload handling, mpg→mp4, orchestration, Gemini calls, JSON merge |
| `services/transcription` | Audio extraction, Whisper word-level ASR |
| `packages/shared` | TypeScript types, timestamp parsing, transcription merge, prompts |
| `scripts/` | Optional research CLIs (frames, scenes, clustering, captioning) |
| `storage/uploads/` | Videos, WAV, word timestamps, segment/summary JSON |

## Session / state model

**Original:** Flask server-side session cookie (`video_filepath`, `transcription_file`, `json_path`).

**New:** Stateless API with `videoId` (filename stem or UUID) returned from upload; client passes `videoId` to segment/summary endpoints. Server resolves paths under `storage/uploads/`.

## Dependencies between services

- Next.js **requires** transcription service for upload flow.
- Next.js **requires** `GEMINI_API_KEY` for segments/summary.
- Transcription service **requires** FFmpeg on PATH and Python with `faster-whisper`.

## Known architectural gaps (original)

- `moviepy` imported in `app.py` but never used.
- `script.js` references `/process/${actionType}` routes that do not exist.
- Research visual pipeline never feeds into Gemini or Whisper.
- No job queue; long videos block HTTP request until transcription completes.
