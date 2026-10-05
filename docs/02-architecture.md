# Architecture

## Pipelines

The repository has two paths: the **production web app** (upload → transcribe → Gemini) and optional **offline research** CLIs under `scripts/`.

```mermaid
flowchart TB
  subgraph production [Production - Web App]
    U[User upload] --> T[Transcription]
    T --> G[Gemini segments/summary]
    G --> UI[Browser UI]
  end

  subgraph research [Research - offline CLIs]
    V[Video file] --> F[1 FPS extraction]
    F --> R[ResNet50 features]
    R --> K[KMeans clustering]
    V --> P[PySceneDetect]
    F --> B[BLIP captions]
  end
```

## System diagram

```mermaid
flowchart TB
  subgraph web [apps/web - Next.js]
    Page[Homepage recorded demo]
    Lab["/lab live upload"]
    API_status["GET /api/status"]
    API_up["POST /api/upload"]
    API_proc["POST /api/process"]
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

  Lab --> API_up
  Lab --> API_status
  Lab --> API_proc
  API_up --> FF
  API_up --> trans
  trans --> Storage[(storage/uploads)]
  API_proc --> Gemini
  API_seg --> Gemini
  API_sum --> Gemini
  API_proc --> Storage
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

Stateless API: upload returns a `videoId` (filename stem). The client passes `videoId` to `/api/process` (UI) or to `/api/segments` / `/api/summary` individually (scripts, eval). The server resolves paths under `storage/uploads/`.

## Dependencies between services

- Next.js **requires** the transcription service for the upload flow.
- Next.js **requires** `GEMINI_API_KEY` for segments and summary.
- The transcription service **requires** FFmpeg on `PATH` and Python with `faster-whisper`.

## Known limitations

- Research visual pipelines (`scripts/`) are not wired into the web app.
- No job queue; long videos block the upload HTTP request until transcription completes.
