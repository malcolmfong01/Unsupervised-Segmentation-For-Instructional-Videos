#!/usr/bin/env python3
"""Download HTM-Align videos from YouTube by video ID."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_VIDEO_DIR = REPO_ROOT / "data" / "htm_align" / "videos"
DEFAULT_LIST = REPO_ROOT / "data" / "htm_align" / "splits" / "full_80.txt"
MIN_VALID_BYTES = 1_000_000
YTDLP_FORMATS = ("bv*+ba/b", "18/22/b")


def load_video_ids(path: Path, limit: int | None) -> list[str]:
    ids = [
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    return ids[:limit] if limit else ids


def is_valid_download(target: Path) -> bool:
    if not target.is_file():
        return False
    return target.stat().st_size >= MIN_VALID_BYTES


def cleanup_partials(output_dir: Path, video_id: str) -> None:
    for leftover in output_dir.glob(f"{video_id}*"):
        if leftover.name == f"{video_id}.mp4":
            continue
        leftover.unlink(missing_ok=True)


def yt_dlp_base_args() -> list[str]:
    args = ["--no-update", "--no-playlist", "--merge-output-format", "mp4"]
    node = shutil.which("node")
    if node:
        args.extend(["--js-runtimes", f"node:{node}"])
    return args


def download_video(
    video_id: str,
    output_dir: Path,
    yt_dlp_cmd: list[str],
    *,
    force: bool = False,
) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    target = output_dir / f"{video_id}.mp4"
    if target.exists() and not force:
        if is_valid_download(target):
            return target
        target.unlink()

    url = f"https://www.youtube.com/watch?v={video_id}"
    last_error: Exception | None = None
    for fmt in YTDLP_FORMATS:
        cleanup_partials(output_dir, video_id)
        cmd = [
            *yt_dlp_cmd,
            *yt_dlp_base_args(),
            "-f",
            fmt,
            "-o",
            str(target),
            url,
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode == 0 and is_valid_download(target):
            return target
        detail = (result.stderr or result.stdout or f"yt-dlp failed ({fmt})").strip()
        last_error = RuntimeError(detail.splitlines()[-1] if detail else f"yt-dlp failed ({fmt})")
        if target.exists() and not is_valid_download(target):
            target.unlink()

    raise last_error or RuntimeError(f"Download failed: {video_id}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video-list", type=Path, default=DEFAULT_LIST)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_VIDEO_DIR)
    parser.add_argument("--limit", type=int, help="Download only the first N IDs (smoke test)")
    parser.add_argument("--video-id", action="append", dest="video_ids", help="Explicit YouTube ID")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-download even if a file already exists",
    )
    args = parser.parse_args()

    yt_dlp = shutil.which("yt-dlp")
    if not yt_dlp:
        yt_dlp_cmd = [sys.executable, "-m", "yt_dlp"]
        probe = subprocess.run(yt_dlp_cmd + ["--version"], capture_output=True)
        if probe.returncode != 0:
            print(
                "yt-dlp is required. Install with: pip install yt-dlp",
                file=sys.stderr,
            )
            return 1
    else:
        yt_dlp_cmd = [yt_dlp]

    video_ids = args.video_ids or load_video_ids(args.video_list, args.limit)
    failures: list[str] = []

    for video_id in video_ids:
        try:
            path = download_video(
                video_id,
                args.output_dir,
                yt_dlp_cmd,
                force=args.force,
            )
            print(f"OK {video_id} -> {path}")
        except (subprocess.CalledProcessError, RuntimeError) as exc:
            failures.append(video_id)
            print(f"FAIL {video_id}: {exc}", file=sys.stderr)

    if failures:
        print(f"\nFailed downloads: {', '.join(failures)}", file=sys.stderr)
        return 1

    print(f"Downloaded {len(video_ids)} video(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
