"""FastAPI service: FFmpeg + faster-whisper for word-level transcription."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from transcriber import transcribe_video

load_dotenv()

app = FastAPI(
    title="FYP Transcription Service",
    version="1.0.0",
    description="Extracts speech with per-word timestamps using faster-whisper.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TranscribeRequest(BaseModel):
    video_path: str = Field(..., description="Absolute path to video file")
    output_dir: Optional[str] = Field(
        None, description="Directory for {video_stem}_word_timestamps.txt"
    )


class TranscribeResponse(BaseModel):
    word_timestamps_file: str


class HealthResponse(BaseModel):
    status: str
    whisper_model: str
    whisper_device: str


@app.get("/health", response_model=HealthResponse)
def health():
    return HealthResponse(
        status="ok",
        whisper_model=os.getenv("WHISPER_MODEL", "distil-large-v3"),
        whisper_device=os.getenv("WHISPER_DEVICE", "cpu"),
    )


@app.post("/transcribe", response_model=TranscribeResponse)
def transcribe(request: TranscribeRequest):
    video_path = Path(request.video_path).resolve()
    if not video_path.is_file():
        raise HTTPException(status_code=404, detail=f"Video not found: {video_path}")

    output_dir = request.output_dir
    if output_dir:
        Path(output_dir).mkdir(parents=True, exist_ok=True)

    try:
        word_file = transcribe_video(
            str(video_path),
            output_dir=output_dir,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return TranscribeResponse(word_timestamps_file=word_file)
