"""Audio extraction and faster-whisper transcription with word-level timestamps."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


def _configure_huggingface_cache() -> str:
    """
    Use a project-local cache so Whisper can download models without writing
    to ~/.cache (often blocked by macOS privacy / sandbox).
    """
    repo_root = Path(__file__).resolve().parents[2]
    cache_root = os.getenv("WHISPER_CACHE_DIR") or os.getenv("HF_HOME")
    if not cache_root:
        cache_root = str(repo_root / "storage" / "huggingface")

    cache_path = Path(cache_root).expanduser().resolve()
    hub_cache = cache_path / "hub"
    cache_path.mkdir(parents=True, exist_ok=True)
    hub_cache.mkdir(parents=True, exist_ok=True)

    os.environ["HF_HOME"] = str(cache_path)
    os.environ["HUGGINGFACE_HUB_CACHE"] = str(hub_cache)
    os.environ["XDG_CACHE_HOME"] = str(cache_path)
    return str(cache_path)


_configure_huggingface_cache()

import subprocess

from faster_whisper import WhisperModel

DEFAULT_MODEL = "distil-large-v3"
DEFAULT_DEVICE = "cpu"
DEFAULT_COMPUTE_TYPE = "int8"

FALLBACK_MODEL = "medium"


def extract_audio(input_video: str) -> str:
    """Extract mono 16 kHz WAV audio next to the source video."""
    output_path = f"{os.path.splitext(input_video)[0]}.wav"
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        input_video,
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        output_path,
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "ffmpeg audio extraction failed")
    return output_path


def _load_whisper_model(model_name: str, device: str, compute_type: str) -> WhisperModel:
    try:
        return WhisperModel(model_name, device=device, compute_type=compute_type)
    except OSError as exc:
        if model_name == FALLBACK_MODEL:
            raise
        err = str(exc).lower()
        if "not permitted" in err or "permission" in err or "errno 1" in err:
            return WhisperModel(FALLBACK_MODEL, device=device, compute_type=compute_type)
        raise


def transcribe_video(
    input_video: str,
    output_dir: str | None = None,
    model_name: str | None = None,
    device: str | None = None,
    compute_type: str | None = None,
) -> str:
    """
    Transcribe video audio and write word_timestamps.txt.

    Returns absolute path to word_timestamps.txt.
    """
    model_name = model_name or os.getenv("WHISPER_MODEL", DEFAULT_MODEL)
    device = device or os.getenv("WHISPER_DEVICE", DEFAULT_DEVICE)
    compute_type = compute_type or os.getenv("WHISPER_COMPUTE_TYPE", DEFAULT_COMPUTE_TYPE)

    audio_path = extract_audio(input_video)
    model = _load_whisper_model(model_name, device, compute_type)
    segments, _info = model.transcribe(audio_path, word_timestamps=True)

    target_dir = output_dir or os.path.dirname(input_video)
    video_stem = Path(input_video).stem
    word_timestamp_file = os.path.join(target_dir, f"{video_stem}_word_timestamps.txt")

    with open(word_timestamp_file, "w", encoding="utf-8") as word_file:
        for segment in segments:
            if not segment.words:
                continue
            for word in segment.words:
                word_file.write(
                    f"[{word.start:.2f}s -> {word.end:.2f}s] {word.word}\n"
                )

    return word_timestamp_file
