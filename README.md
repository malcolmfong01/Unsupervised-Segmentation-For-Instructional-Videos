# Unsupervised Segmentation For Instructional Videos

Automatically split instructional videos (coffee, CPR, tire change, etc.) into **chapters** with titles, timestamps, descriptions, and aligned speech using **Next.js** + **Gemini** + **Whisper**.

**Repository:** [Unsupervised-Segmentation-For-Instructional-Videos](https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos)

**Default models (free):** `gemini-2.5-flash` + `distil-large-v3` (Whisper)

---

## What you need first

| Tool | Check it works |
|------|----------------|
| **Node.js 20+** | `node -v` |
| **Python 3.11+** | `python3 --version` |
| **FFmpeg** | `ffmpeg -version` |
| **Free Gemini API key** | [Google AI Studio](https://aistudio.google.com/apikey) |

### Install FFmpeg (macOS)

```bash
brew install ffmpeg
```

If you use **Anaconda’s FFmpeg** (no `libx264`), MPG upload still works — the app uses **VideoToolbox** or **OpenH264** instead. For fewer issues, prefer Homebrew: `brew install ffmpeg` and ensure `which ffmpeg` points to `/opt/homebrew/bin/ffmpeg`.

### Install FFmpeg (Windows)

Download from https://www.gyan.dev/ffmpeg/builds/ and add the `bin` folder to your PATH.

---

## Quick start (recommended)

From the project root:

```bash
./scripts/setup.sh
```

Edit `apps/web/.env.local` and set your `GEMINI_API_KEY` ([get one free](https://aistudio.google.com/apikey)).

Start both services in **one terminal**:

```bash
./scripts/run-all.sh
```

Or with npm:

```bash
npm run setup   # first time only
npm run start   # transcription :8001 + web :3000
```

Open **http://localhost:3000**. The status panel should turn **green** when transcription and Gemini are ready.

The first transcription downloads the Whisper model (~800MB for `distil-large-v3`, one-time).

---

## Manual setup (two terminals)

Use this if you prefer separate terminals or only need one service.

### 1. Clone and enter the project

```bash
git clone https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos.git
cd Unsupervised-Segmentation-For-Instructional-Videos
```

### 2. Install dependencies

```bash
./scripts/setup.sh
cp apps/web/.env.local.example apps/web/.env.local
# Edit apps/web/.env.local — set GEMINI_API_KEY
```

### 3. Terminal 1 — Transcription

```bash
./scripts/start-transcription.sh
```

Equivalent: `npm run dev:transcription`

Health check: `curl http://localhost:8001/health`

### 4. Terminal 2 — Web app

```bash
cd apps/web && npm run dev
```

Open **http://localhost:3000**

**Windows:** Run `./scripts/setup.sh` in Git Bash or WSL. For transcription, use `services\transcription\.venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8001` from `services\transcription` after setup.

---

## Fix a broken Python venv

If you moved or renamed the project folder and see `No such file or directory` for `.venv`:

```bash
rm -rf services/transcription/.venv
./scripts/setup.sh
```

Setup automatically recreates broken venvs (including stale paths from an old folder name).

---

## How to use the website

1. Check the **System Status** panel at the top — it should show transcription and Gemini as ready (polls every 15s; refetches when you focus the browser tab).
2. Drag & drop a video or click **Upload from computer** (MP4 works best). Wait while it uploads and transcribes — this can take **several minutes** on a Mac without a GPU.
3. When the video player appears, click **Generate results** to produce segments and a summary in one step (typically 1–2 minutes).
4. Use the **Segments** and **Summary** tabs below. JSON is also saved under `storage/uploads/`.

---

## Troubleshooting

### `No huggingface_hub attribute utils`

Your Python env has `huggingface-hub` 1.x with an older `faster-whisper`. Reinstall transcription deps:

```bash
./scripts/setup.sh
```

Or: `cd services/transcription && .venv/bin/pip install -r requirements.txt` then restart transcription.

### "Transcription service is not running"

Start it: `./scripts/start-transcription.sh` or `npm run dev:transcription`

### "GEMINI_API_KEY is not set"

You did not create `apps/web/.env.local` or the key is empty. Fix the file and **restart** `npm run dev`.

### `Operation not permitted` on `~/.cache/huggingface`

The transcription service downloads Whisper models to **`storage/huggingface/`** inside the project (not your home folder). Restart transcription after changing this:

```bash
./scripts/start-transcription.sh
```

First upload will download ~800MB (one-time). Optional: `export WHISPER_MODEL=medium` for a smaller download.

### Upload is very slow / runs out of memory

Edit `services/transcription/.env` (create it if needed) or set env vars, then restart:

```bash
export WHISPER_MODEL=medium
export WHISPER_COMPUTE_TYPE=int8
./scripts/start-transcription.sh
```

### "ffmpeg: command not found"

Install FFmpeg (see above) and open a **new** terminal.

### Gemini rate limit (429)

Free tier has daily/minute limits. Wait a few minutes or try again tomorrow. Use one video at a time for demos.

### Generate results fails but upload worked

You need a valid `GEMINI_API_KEY` in `apps/web/.env.local`. Segments/summary use Gemini; upload/transcription only need Whisper.

---

## Model defaults (free, best performance)

| Step | Model | Why |
|------|--------|-----|
| Video chapters | `gemini-2.5-flash` | Best free multimodal model for step segmentation |
| Speech + word times | `distil-large-v3` | Near `large-v3` accuracy, ~6× faster (English) |

Change in `apps/web/.env.local`:

```
GEMINI_MODEL=gemini-2.5-flash
```

Change for Whisper (Terminal 1 env or `services/transcription/.env`):

```
WHISPER_MODEL=distil-large-v3
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

---

## HTM-Align evaluation

Scripts live under `scripts/eval/`. Metrics: **R@1** (predicted start inside GT step) and **IoU** @ 0.1 / 0.3 / 0.5.

**Prerequisites:** `./scripts/run-all.sh` running, `SEGMENTATION_PROFILE=htm-align` in `apps/web/.env.local`, `pip install scipy yt-dlp`.

```bash
python3 scripts/eval/convert_htm_align_gt.py
python3 scripts/eval/download_htm_align_videos.py \
  --video-list data/htm_align/splits/sample_30_seed42.txt

python3 scripts/eval/batch_segment.py \
  --video-list data/htm_align/splits/sample_30_seed42.txt \
  --skip-transcribe --skip-existing

# Timestamp-only rebuild (no Gemini):
# npx tsx scripts/eval/build_whisper_predictions.mjs \
#   --video-list data/htm_align/splits/sample_30_seed42.txt

python3 scripts/eval/evaluate_segments.py
```

Outputs: `results/htm_align/metrics.csv`, `summary.json`, `report.md`.

The default split is a random 30-video sample (`data/htm_align/splits/sample_30_seed42.txt`) from `full_80.txt`. Use `--video-list data/htm_align/splits/full_80.txt` for all 80.

---

## Project layout

```
apps/web/                 Next.js UI + API
services/transcription/   Python: FFmpeg + faster-whisper
packages/shared/          Shared prompts & JSON helpers
storage/uploads/          Uploaded videos & outputs (gitignored)
data/htm_align/           HTM-Align GT + splits
data/crosstask/           CrossTask GT (stretch)
results/                  Eval metrics (gitignored outputs)
docs/                     Full technical documentation
data/benchmark-videos/    Benchmark videos (mpg files gitignored)
reference/                Sample outputs, FYP report, screenshots
scripts/                  setup, run-all, eval/, research/, test/ — see scripts/README.md
```

More detail: [docs/README.md](docs/README.md)

---

## Production build (optional)

```bash
cd apps/web
npm run build
npm run start
```

Still run `./scripts/start-transcription.sh` on port 8001 separately.

---

## Link to GitHub

Use this checklist when publishing or connecting a remote.

1. On GitHub, create a new repository named **`Unsupervised-Segmentation-For-Instructional-Videos`** (empty: no README, no `.gitignore`, no license — this repo already has them).
2. Replace `malcolmfong01` in `package.json` and in this README with your GitHub username.
3. From the project root (after commits are ready):

```bash
git remote add origin https://github.com/malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos.git
git branch -M main
git push -u origin main
```

**SSH instead of HTTPS:**

```bash
git remote add origin git@github.com:malcolmfong01/Unsupervised-Segmentation-For-Instructional-Videos.git
git push -u origin main
```

**Before the first push**

- Copy benchmark `.mpg` files into `data/benchmark-videos/` on each machine (they are gitignored).
- Never commit `apps/web/.env.local` or real API keys.

## License

MIT — see [LICENSE](LICENSE).
