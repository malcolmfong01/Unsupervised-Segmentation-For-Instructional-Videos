# Setup

Install, run the app, and score pipeline E. For what the project is, see [README.md](README.md).

## What you need

| Tool               | Check                                                  |
| ------------------ | ------------------------------------------------------ |
| **Node.js 20+**    | `node -v`                                              |
| **Python 3.11+**   | `python3 --version`                                    |
| **FFmpeg**         | `ffmpeg -version`                                      |
| **Gemini API key** | [Google AI Studio](https://aistudio.google.com/apikey) |

### FFmpeg (macOS)

```bash
brew install ffmpeg
```

If you use **Anaconda’s FFmpeg** (no `libx264`), MPG upload still works — the app uses **VideoToolbox** or **OpenH264**. Prefer Homebrew and `which ffmpeg` → `/opt/homebrew/bin/ffmpeg`.

### FFmpeg (Windows)

Download from [https://www.gyan.dev/ffmpeg/builds/](https://www.gyan.dev/ffmpeg/builds/) and add `bin` to PATH.

## Quick start

From the project root:

```bash
./scripts/setup.sh
```

Copy `apps/web/.env.local.example` to `apps/web/.env.local` and set `GEMINI_API_KEY`. Default model is `gemini-3.6-flash`.

Start both services in one terminal:

```bash
./scripts/run-all.sh
```

Or:

```bash
npm run setup   # first time only
npm run start   # transcription :8001 + web :3000
```

Open **[http://localhost:3000](http://localhost:3000)**. The first transcription downloads the Whisper model (~800MB for `distil-large-v3`, one-time).

## Manual setup (two terminals)

```bash
git clone https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos.git
cd Unsupervised-Segmentation-For-Instructional-Videos
./scripts/setup.sh
cp apps/web/.env.local.example apps/web/.env.local
# Edit apps/web/.env.local — set GEMINI_API_KEY
```

Terminal 1 — transcription:

```bash
./scripts/start-transcription.sh
```

Health check: `curl http://localhost:8001/health`

Terminal 2 — web:

```bash
cd apps/web && npm run dev
```

**Windows:** run `./scripts/setup.sh` in Git Bash or WSL. For transcription, from `services\transcription` after setup:

`services\transcription\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001`

## How to use the site

1. **[http://localhost:3000](http://localhost:3000)** — recorded pipeline E run on Paniaram. No Gemini. Click a chapter to play that start–end. If the player is blank:

```bash
 cp data/htm_align/videos/-0XlcSx1lNs.mp4 apps/web/public/demo/paniaram.mp4
```

2. **[http://localhost:3000/lab](http://localhost:3000/lab)** — live upload. Instructional Gemini chapterer, **not** pipeline E. System Status there needs Whisper and `GEMINI_API_KEY`.

## Broken Python venv

If you moved the project folder and see `No such file or directory` for `.venv`:

```bash
rm -rf services/transcription/.venv
./scripts/setup.sh
```

## Models

| Step                                | Default            | Env                                              |
| ----------------------------------- | ------------------ | ------------------------------------------------ |
| Chapters (live `/lab` and eval API) | `gemini-3.6-flash` | `GEMINI_MODEL` in `apps/web/.env.local`          |
| Speech + word times                 | `distil-large-v3`  | `WHISPER_MODEL` in `services/transcription/.env` |

```
GEMINI_MODEL=gemini-3.6-flash
```

```
WHISPER_MODEL=distil-large-v3
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

## HTM-Align evaluation

Scripts: `scripts/eval/`. Metrics: **R@1** and **IoU** @ 0.1 / 0.3 / 0.5. Details: [docs/08-evaluation-pipeline.md](docs/08-evaluation-pipeline.md).

Prerequisites: `./scripts/run-all.sh` running, `SEGMENTATION_PROFILE=htm-align` in `apps/web/.env.local`, `pip install scipy yt-dlp`.

```bash
python3 scripts/eval/convert_htm_align_gt.py
python3 scripts/eval/download_htm_align_videos.py \
  --video-list data/htm_align/splits/sample_40.txt

python3 scripts/eval/batch_segment.py \
  --mode full-refined \
  --video-list data/htm_align/splits/sample_40.txt \
  --skip-transcribe --skip-existing

python3 scripts/eval/evaluate_segments.py \
  --predictions results/htm_align/predictions_refined \
  --ground-truth data/htm_align/gt \
  --video-list data/htm_align/splits/sample_40.txt \
  --output results/htm_align/eval_e_n40
```

Pipeline **E**: Whisper phrases → Gemini group → titles → `refineBoundaries`. Predictions: `results/htm_align/predictions_refined/`. Headline scores: `results/htm_align/eval_e_n40/` on `data/htm_align/splits/sample_40.txt` (40 videos; the draw was not recorded): start-in-interval 0.598, IoU@0.5 0.475, pred/GT 2.988. The 4 Oct 2026 four-setup table is `results/htm_align/ablation_e0c56a3/`, not the directories `evaluate_segments.py --ablation` reads.

Do not score unmerged Whisper dumps: extra predicted starts inflate R@1.

## Production build (optional)

```bash
cd apps/web
npm run build
npm run start
```

Still run `./scripts/start-transcription.sh` on port 8001 separately.

## Troubleshooting

### `No huggingface_hub attribute utils`

`huggingface-hub` 1.x with an older `faster-whisper`. Reinstall:

```bash
./scripts/setup.sh
```

Or: `cd services/transcription && .venv/bin/pip install -r requirements.txt` then restart transcription.

### "Transcription service is not running"

`./scripts/start-transcription.sh` or `npm run dev:transcription`

### "GEMINI_API_KEY is not set"

Create `apps/web/.env.local` with a non-empty key and restart the web server.

### `Operation not permitted` on `~/.cache/huggingface`

Models download to `storage/huggingface/` in this repo. Restart transcription after changing that. First run ~800MB. Smaller: `export WHISPER_MODEL=medium`.

### Upload is very slow / runs out of memory

In `services/transcription/.env` or the environment, then restart:

```bash
export WHISPER_MODEL=medium
export WHISPER_COMPUTE_TYPE=int8
./scripts/start-transcription.sh
```

### "ffmpeg: command not found"

Install FFmpeg (above) and open a **new** terminal.

### Gemini rate limit (429)

Free tier has daily/minute limits. Wait, or run one video at a time.

### Generate on `/lab` fails but upload worked

Segments/summary need `GEMINI_API_KEY`. Upload/transcription only need Whisper.

Never commit `apps/web/.env.local` or real API keys.
