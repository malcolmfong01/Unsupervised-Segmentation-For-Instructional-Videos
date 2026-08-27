# Model Recommendations

**Current project defaults (free, best performance):**

| Stage | Model | Env variable |
|-------|--------|--------------|
| Segmentation + summary | `gemini-2.5-flash` | `GEMINI_MODEL` |
| Speech (word timestamps) | `distil-large-v3` | `WHISPER_MODEL` |
| Gemini temperature | `0.4` | `GEMINI_TEMPERATURE` |

---

## Production pipeline

### Multimodal segmentation and summary

| Model | Cost | Quality | Caveats |
|-------|------|---------|---------|
| **`gemini-2.5-flash`** (default) | Free tier | Best free cloud option for instructional steps | API key required; rate limits |
| `gemini-2.0-flash` | Free tier | Good baseline | Older than 2.5 Flash |
| `gemini-2.5-flash-lite` | Free tier | Faster, more requests/day | Weaker boundaries |
| `gemini-2.5-pro` | Mostly paid / tiny free quota | Higher quality | Not for batch benchmarks on free tier |

Get a free key: https://aistudio.google.com/apikey

### Speech-to-text

| Model | Cost | Quality | Caveats |
|-------|------|---------|---------|
| **`distil-large-v3`** (default) | $0 local | ~1% WER behind `large-v3`, 6× faster | **English only** |
| `large-v3` | $0 local | Best WER | Slow on CPU; needs ~4–6GB VRAM on GPU |
| `medium` | $0 local | Good | **Fallback** if distil is too slow on Mac CPU |
| `small` | $0 local | OK | Fast demos only |

Env (transcription service):

```bash
WHISPER_MODEL=distil-large-v3
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

**Mac CPU too slow?** Set `WHISPER_MODEL=medium` and restart `./scripts/start-transcription.sh`.

---

## Research pipeline (`scripts/`)

| Component | Recommended | Notes |
|-----------|-------------|-------|
| Scene detection | PySceneDetect `content` | Not semantic “steps” |
| Frame features | ResNet50 or CLIP | CLIP better semantics |
| Clustering | KMeans + silhouette | `scripts/research/cluster_frames.py` |
| Captions | BLIP base | BLIP-2 if quality matters |

---

## Full `.env` example

See root [`.env.example`](../.env.example) and [`apps/web/.env.local.example`](../apps/web/.env.local.example).
