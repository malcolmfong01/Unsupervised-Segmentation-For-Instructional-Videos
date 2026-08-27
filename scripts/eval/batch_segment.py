#!/usr/bin/env python3
"""Batch transcribe + segment videos via the local Next.js and Whisper services."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_UPLOAD_DIR = REPO_ROOT / "storage" / "uploads"
DEFAULT_MANIFEST = REPO_ROOT / "data" / "eval" / "tier_a" / "manifest.json"


def http_json(
    method: str,
    url: str,
    payload: dict | None = None,
    timeout: float = 600.0,
) -> dict:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8")
            return json.loads(body)
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {url} failed ({exc.code}): {detail}") from exc


def wait_for_ready(base_url: str, timeout_sec: float = 120.0) -> None:
    deadline = time.time() + timeout_sec
    status_url = f"{base_url.rstrip('/')}/api/status"
    while time.time() < deadline:
        try:
            payload = http_json("GET", status_url, timeout=10.0)
            if payload.get("success") and payload.get("data", {}).get("ready"):
                return
        except Exception:
            pass
        time.sleep(2.0)
    raise TimeoutError(f"Services not ready at {status_url}")


def pick_video_encoder() -> list[str]:
    probe = subprocess.run(
        ["ffmpeg", "-hide_banner", "-encoders"],
        capture_output=True,
        text=True,
        check=False,
    )
    encoders = probe.stdout
    if "libx264" in encoders:
        return ["-c:v", "libx264"]
    if "h264_videotoolbox" in encoders:
        return ["-c:v", "h264_videotoolbox"]
    return ["-c:v", "mpeg4"]


def ensure_mp4(source: Path, upload_dir: Path, video_id: str) -> Path:
    upload_dir.mkdir(parents=True, exist_ok=True)
    target = upload_dir / f"{video_id}.mp4"

    if source.suffix.lower() == ".mp4":
        if source.resolve() != target.resolve():
            shutil.copy2(source, target)
        return target

    if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
        return target

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(source),
        *pick_video_encoder(),
        "-c:a",
        "aac",
        str(target),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "ffmpeg conversion failed")
    return target


def transcribe(
    transcription_url: str,
    video_path: Path,
    upload_dir: Path,
    archive_timestamps: bool,
    video_id: str,
) -> None:
    payload = {
        "video_path": str(video_path.resolve()),
        "output_dir": str(upload_dir.resolve()),
    }
    response = http_json(
        "POST",
        f"{transcription_url.rstrip('/')}/transcribe",
        payload,
        timeout=1800.0,
    )
    word_file = Path(response["word_timestamps_file"])
    if archive_timestamps and word_file.exists():
        archive_path = upload_dir / f"{video_id}_word_timestamps.txt"
        shutil.copy2(word_file, archive_path)


def segment(base_url: str, video_id: str, timeout: float) -> list:
    payload = http_json(
        "POST",
        f"{base_url.rstrip('/')}/api/segments",
        {"videoId": video_id},
        timeout=timeout,
    )
    if not payload.get("success"):
        raise RuntimeError(payload.get("message", "Segmentation failed"))
    return payload["data"]


def load_manifest(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("Manifest must be a JSON array")
    return data


def load_video_list(path: Path) -> list[str]:
    return [
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]


def resolve_jobs(args: argparse.Namespace) -> list[dict]:
    if args.manifest:
        manifest = load_manifest(Path(args.manifest))
        if args.video_list:
            allowed = set(load_video_list(Path(args.video_list)))
            manifest = [entry for entry in manifest if entry["videoId"] in allowed]
        return manifest

    if args.video_list:
        jobs = []
        for video_id in load_video_list(Path(args.video_list)):
            source = Path(args.source_dir) / f"{video_id}.mp4"
            jobs.append({"videoId": video_id, "source": str(source)})
        return jobs

    raise ValueError("Provide --manifest or --video-list")


def process_video(
    entry: dict,
    args: argparse.Namespace,
    upload_dir: Path,
    output_dir: Path,
) -> None:
    video_id = entry["videoId"]
    output_path = output_dir / f"{video_id}_segments.json"
    if args.skip_existing and output_path.exists():
        print(f"SKIP {video_id} (exists)")
        return

    source = Path(entry.get("source", ""))
    if not source.is_file():
        raise FileNotFoundError(f"Source video not found for {video_id}: {source}")

    print(f"START {video_id}")
    video_path = ensure_mp4(source, upload_dir, video_id)

    if not args.skip_transcribe:
        transcribe(
            args.transcription_url,
            video_path,
            upload_dir,
            archive_timestamps=args.archive_timestamps,
            video_id=video_id,
        )

    segments = segment(args.base_url, video_id, timeout=args.segment_timeout)
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(segments, indent=2), encoding="utf-8")
    print(f"DONE {video_id} ({len(segments)} segments) -> {output_path}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, help="Tier A manifest.json with source paths")
    parser.add_argument("--video-list", type=Path, help="Optional subset list of video IDs")
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=REPO_ROOT / "data" / "htm_align" / "videos",
        help="Directory of {videoId}.mp4 files for --video-list without manifest",
    )
    parser.add_argument(
        "--base-url",
        default="http://localhost:3000",
        help="Next.js base URL",
    )
    parser.add_argument(
        "--transcription-url",
        default="http://localhost:8001",
        help="Whisper FastAPI base URL",
    )
    parser.add_argument(
        "--upload-dir",
        type=Path,
        default=DEFAULT_UPLOAD_DIR,
        help="Upload/work directory used by the web app",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        required=True,
        help="Directory for copied prediction JSON files",
    )
    parser.add_argument("--skip-transcribe", action="store_true")
    parser.add_argument("--skip-existing", action="store_true")
    parser.add_argument("--archive-timestamps", action="store_true")
    parser.add_argument("--segment-timeout", type=float, default=600.0)
    parser.add_argument("--no-wait", action="store_true", help="Skip /api/status preflight")
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    if not args.manifest and not args.video_list:
        args.manifest = DEFAULT_MANIFEST

    if not args.no_wait:
        wait_for_ready(args.base_url)

    jobs = resolve_jobs(args)
    failures: list[str] = []

    for entry in jobs:
        try:
            process_video(entry, args, args.upload_dir, args.output_dir)
        except Exception as exc:  # noqa: BLE001
            failures.append(f"{entry['videoId']}: {exc}")
            print(f"ERROR {entry['videoId']}: {exc}", file=sys.stderr)

    if failures:
        print("\nFailures:", file=sys.stderr)
        for item in failures:
            print(f"  - {item}", file=sys.stderr)
        return 1

    print(f"Completed {len(jobs)} video(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
