# Instructional Video Action Segmentation

Automatically split instructional videos (coffee, CPR, tire change, etc.) into **chapters** with titles, timestamps, descriptions, and aligned speech — reimplementation of Alan Wong's FYP using **Next.js** + **Gemini** + **Whisper**.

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

## Setup (copy-paste)

Open a terminal and run these commands **one block at a time**.

### 1. Go to the project folder

```bash
cd "/Users/mal/Documents/ntu/current/fyp/reimplementation of alans work"
```

*(Change the path if your folder is somewhere else.)*

### 2. Create your API key file

```bash
cp apps/web/.env.local.example apps/web/.env.local
```

Open `apps/web/.env.local` in any editor and replace `your_key_here` with your real key:

```
GEMINI_API_KEY=AIza...your_actual_key...
```

Save the file.

### 3. Install the Python transcription service

```bash
cd services/transcription
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**Windows** (use this instead of `source`):

```cmd
cd services\transcription
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

The first time you transcribe a video, Whisper will **download the model** (~800MB for `distil-large-v3`). This is normal.

### 4. Install the web app

```bash
cd "/Users/mal/Documents/ntu/current/fyp/reimplementation of alans work/apps/web"
npm install
```

---

## Run the app (two terminals)

You need **two terminal windows** open at the same time.

### Terminal 1 — Transcription service (leave running)

```bash
cd "/Users/mal/Documents/ntu/current/fyp/reimplementation of alans work/services/transcription"
source .venv/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8001
```

**Windows:**

```cmd
cd services\transcription
.venv\Scripts\activate
uvicorn main:app --host 0.0.0.0 --port 8001
```

You should see: `Uvicorn running on http://0.0.0.0:8001`

Test it (optional, new terminal):

```bash
curl http://localhost:8001/health
```

Expected: `{"status":"ok","whisper_model":"distil-large-v3",...}`

### Terminal 2 — Web app (leave running)

```bash
cd "/Users/mal/Documents/ntu/current/fyp/reimplementation of alans work/apps/web"
npm run dev
```

Open in your browser:

**http://localhost:3000**

You should see a **System status** panel at the top:

- **Green** — transcription service + Gemini API key are both ready → full app works
- **Yellow** — something is missing (usually `GEMINI_API_KEY` in `.env.local`)

Refresh the page after fixing `.env.local` or starting the transcription service.

**One-command start (after setup):**

```bash
./scripts/setup.sh    # first time only
./scripts/run-all.sh  # starts both services
```

---

## How to use the website

1. Click **Choose file** and pick a video (MP4 works best).
2. Click **Upload video** and wait. Transcription can take **several minutes** on a Mac without a GPU.
3. When you see **Transcription complete**, click:
   - **Generate segments** — chapter table with speech per step
   - **Generate summary** — title, keywords, main points, paragraph summary
4. Results appear below the buttons. JSON is also saved under `storage/uploads/`.

---

## Troubleshooting

### "Transcription service is not running"

Terminal 1 is not running, or you forgot `source .venv/bin/activate`. Start Terminal 1 again.

### "GEMINI_API_KEY is not set"

You did not create `apps/web/.env.local` or the key is empty. Fix the file and **restart** `npm run dev`.

### `Operation not permitted` on `~/.cache/huggingface`

The transcription service now downloads Whisper models to **`storage/huggingface/`** inside the project (not your home folder). **Restart** the transcription server after pulling this fix:

```bash
cd services/transcription
source .venv/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8001
```

First upload will download ~800MB (one-time). Optional: `export WHISPER_MODEL=medium` for a smaller download.

### Upload is very slow / runs out of memory

Edit `services/transcription/.env` (create it if needed) or set env vars before uvicorn:

```bash
export WHISPER_MODEL=medium
export WHISPER_COMPUTE_TYPE=int8
uvicorn main:app --host 0.0.0.0 --port 8001
```

Then restart Terminal 1.

### "ffmpeg: command not found"

Install FFmpeg (see above) and open a **new** terminal.

### Gemini rate limit (429)

Free tier has daily/minute limits. Wait a few minutes or try again tomorrow. Use one video at a time for demos.

### Segments button fails but upload worked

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

## Project layout

```
apps/web/                 Next.js UI + API
services/transcription/   Python: FFmpeg + faster-whisper
packages/shared/          Shared prompts & JSON helpers
storage/uploads/          Uploaded videos & outputs (gitignored)
docs/                     Full technical documentation
data/benchmark-videos/    Benchmark videos (mpg files gitignored)
reference/                Sample outputs, FYP report, screenshots
legacy/                   Original Flask codebase (gitignored, local only)
```

More detail: [docs/README.md](docs/README.md)

---

## Production build (optional)

```bash
cd apps/web
npm run build
npm run start
```

Still run the transcription service on port 8001 separately.

---

## Replacing Alan's original work

This repo is a full replacement for the Flask app in `legacy/`:

| Alan's stack | Your stack |
|--------------|------------|
| Flask + Jinja | Next.js 15 |
| In-process Whisper | `services/transcription` (FastAPI) |
| `video_processor.py` | `apps/web/lib/gemini.ts` |
| `static/uploads/` | `storage/uploads/` |

When everything works, you can delete `legacy/` if you no longer need the reference.

---

## License

MIT (original FYP by Alan Wong)
