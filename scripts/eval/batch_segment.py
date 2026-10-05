#!/usr/bin/env python3
"""Batch transcribe and segment HTM-Align videos via local web and Whisper services."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lib.common import (
    DEFAULT_HTM_SAMPLE_SPLIT,
    DEFAULT_HTM_VIDEO_DIR,
    DEFAULT_UPLOAD_DIR,
    REPO_ROOT,
    http_json,
    load_video_list,
    wait_for_services,
)


def fetch_segmentation_profile(base_url: str) -> dict:
    payload = http_json("GET", f"{base_url.rstrip('/')}/api/status", timeout=10.0)
    if not payload.get("success"):
        raise RuntimeError(f"Status check failed: {payload}")
    segmentation = payload.get("data", {}).get("segmentation")
    if not segmentation:
        raise RuntimeError("Status response missing segmentation settings")
    return segmentation


def write_segmentation_profile(output_dir: Path, profile: dict) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    path = output_dir / "segmentation_profile.json"
    path.write_text(json.dumps(profile, indent=2) + "\n", encoding="utf-8")
    print(f"Segmentation profile: {profile.get('profile', 'unknown')}")
    print(f"Wrote {path}")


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


def transcribe(transcription_url: str, video_path: Path, upload_dir: Path) -> None:
    http_json(
        "POST",
        f"{transcription_url.rstrip('/')}/transcribe",
        {
            "video_path": str(video_path.resolve()),
            "output_dir": str(upload_dir.resolve()),
        },
        timeout=1800.0,
    )


def _parse_retry_delay_sec(message: str) -> float:
    match = re.search(r"retry in ([0-9.]+)s", message, re.IGNORECASE)
    if match:
        return float(match.group(1)) + 2.0
    if "503" in message or "UNAVAILABLE" in message:
        return 90.0
    return 60.0


def _is_daily_quota_error(message: str) -> bool:
    compact = message.upper().replace("_", "")
    return "PERDAY" in compact or "FREE_TIER_REQUESTS" in message.upper()


def _is_retryable_gemini_error(message: str) -> bool:
    if _is_daily_quota_error(message):
        return False
    upper = message.upper()
    return (
        "429" in message
        or "RESOURCE_EXHAUSTED" in upper
        or "503" in message
        or "UNAVAILABLE" in upper
        or "HIGH DEMAND" in upper
    )


VALID_MODES = ("vision-only", "vision-text", "heuristic", "gemini-grouped", "full-refined")

MODE_OUTPUT_DIRS = {
    "vision-only": "predictions_vision_only",
    "vision-text": "predictions_vision_text",
    "heuristic": "predictions_heuristic",
    "gemini-grouped": "predictions_gemini_grouped",
    "full-refined": "predictions_refined",
}


def segment(
    base_url: str,
    video_id: str,
    timeout: float,
    *,
    mode: str = "gemini-grouped",
    max_429_retries: int = 5,
) -> list:
    url = f"{base_url.rstrip('/')}/api/segments"
    last_error: Exception | None = None
    for attempt in range(max_429_retries + 1):
        try:
            payload = http_json(
                "POST",
                url,
                {"videoId": video_id, "mode": mode},
                timeout=timeout,
            )
            if not payload.get("success"):
                raise RuntimeError(payload.get("message", "Segmentation failed"))
            return payload["data"]
        except RuntimeError as exc:
            last_error = exc
            message = str(exc)
            if not _is_retryable_gemini_error(message) or attempt >= max_429_retries:
                raise
            delay = _parse_retry_delay_sec(message)
            print(
                f"RETRY {video_id} after Gemini capacity error "
                f"({attempt + 1}/{max_429_retries}) in {delay:.0f}s",
                flush=True,
            )
            time.sleep(delay)
    raise last_error or RuntimeError("Segmentation failed")


def process_video(
    video_id: str,
    source_dir: Path,
    args: argparse.Namespace,
    upload_dir: Path,
    output_dir: Path,
) -> bool:
    output_path = output_dir / f"{video_id}_segments.json"
    if args.skip_existing and output_path.exists():
        print(f"SKIP {video_id} (exists)", flush=True)
        return False

    source = source_dir / f"{video_id}.mp4"
    if not source.is_file():
        raise FileNotFoundError(f"Source video not found: {source}")

    max_mb = args.max_source_mb
    if max_mb > 0:
        size_mb = source.stat().st_size / 1_000_000
        if size_mb > max_mb:
            print(
                f"SKIP {video_id} (source {size_mb:.0f} MB > {max_mb} MB cap)",
                flush=True,
            )
            return False

    print(f"START {video_id} [mode={args.mode}]", flush=True)
    video_path = ensure_mp4(source, upload_dir, video_id)

    skip_transcribe = args.skip_transcribe or args.mode == "vision-only"
    if not skip_transcribe:
        transcribe(args.transcription_url, video_path, upload_dir)

    segments = segment(
        args.base_url,
        video_id,
        timeout=args.segment_timeout,
        mode=args.mode,
        max_429_retries=args.max_429_retries,
    )
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(segments, indent=2), encoding="utf-8")
    print(f"DONE {video_id} ({len(segments)} segments) -> {output_path}", flush=True)
    return True


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--mode",
        choices=VALID_MODES,
        default="full-refined",
        help="Segmentation mode (default: full-refined, pipeline E)",
    )
    parser.add_argument(
        "--video-list",
        type=Path,
        default=DEFAULT_HTM_SAMPLE_SPLIT,
        help="Newline-separated HTM-Align video IDs",
    )
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=DEFAULT_HTM_VIDEO_DIR,
        help="Directory of {videoId}.mp4 files",
    )
    parser.add_argument("--base-url", default="http://localhost:3000", help="Next.js base URL")
    parser.add_argument(
        "--transcription-url",
        default="http://localhost:8001",
        help="Whisper FastAPI base URL",
    )
    parser.add_argument("--upload-dir", type=Path, default=DEFAULT_UPLOAD_DIR)
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="Override output directory (default: results/htm_align/<mode_dir>)",
    )
    parser.add_argument("--skip-transcribe", action="store_true")
    parser.add_argument("--skip-existing", action="store_true")
    parser.add_argument(
        "--max-source-mb",
        type=float,
        default=0.0,
        help="Skip videos larger than this many MB (0 = no cap). Caps Gemini/Whisper cost.",
    )
    parser.add_argument("--segment-timeout", type=float, default=600.0)
    parser.add_argument(
        "--max-429-retries",
        type=int,
        default=5,
        help="Retries per video when Gemini returns HTTP 429",
    )
    parser.add_argument(
        "--inter-video-delay",
        type=float,
        default=30.0,
        help="Seconds to wait between videos (reduces per-minute token bursts)",
    )
    parser.add_argument("--no-wait", action="store_true", help="Skip /api/status preflight")
    parser.add_argument(
        "--unattended",
        action="store_true",
        help="Keep going overnight: skip existing, wait out Gemini daily quota, retry failures",
    )
    parser.add_argument(
        "--quota-wait-sec",
        type=float,
        default=3600.0,
        help="With --unattended, sleep this long after a daily quota error (default 1h)",
    )
    parser.add_argument(
        "--max-quota-waits",
        type=int,
        default=36,
        help="With --unattended, give up after this many quota sleeps (default 36h)",
    )
    parser.add_argument(
        "--max-video-attempts",
        type=int,
        default=3,
        help="With --unattended, skip a video after this many non-quota failures",
    )
    return parser


def resolve_output_dir(args: argparse.Namespace) -> Path:
    if args.output_dir is not None:
        return args.output_dir
    results_root = REPO_ROOT / "results" / "htm_align"
    return results_root / MODE_OUTPUT_DIRS[args.mode]


def pending_video_ids(
    video_ids: list[str], output_dir: Path, skip_existing: bool
) -> list[str]:
    pending: list[str] = []
    for video_id in video_ids:
        dest = output_dir / f"{video_id}_segments.json"
        if skip_existing and dest.exists():
            continue
        pending.append(video_id)
    return pending


def _should_wait_for_quota(message: str, unattended: bool) -> bool:
    if _is_daily_quota_error(message):
        return True
    return unattended and _is_retryable_gemini_error(message)


def run_pass(
    video_ids: list[str],
    args: argparse.Namespace,
    output_dir: Path,
    attempts: dict[str, int],
) -> tuple[int, bool, list[str]]:
    """Process pending videos once. Returns (n_done, quota_hit, failures)."""
    failures: list[str] = []
    done = 0
    for index, video_id in enumerate(video_ids):
        processed = False
        try:
            processed = process_video(
                video_id, args.source_dir, args, args.upload_dir, output_dir
            )
        except Exception as exc:  # noqa: BLE001
            message = str(exc)
            print(f"ERROR {video_id}: {exc}", file=sys.stderr, flush=True)
            if _should_wait_for_quota(message, args.unattended):
                print(
                    f"QUOTA {video_id}: waiting {args.quota_wait_sec:.0f}s then retrying",
                    file=sys.stderr,
                    flush=True,
                )
                return done, True, failures
            attempts[video_id] = attempts.get(video_id, 0) + 1
            failures.append(f"{video_id}: {exc}")
            if args.unattended and attempts[video_id] >= args.max_video_attempts:
                print(
                    f"GIVE UP {video_id} after {attempts[video_id]} failures",
                    file=sys.stderr,
                    flush=True,
                )
        else:
            if processed:
                done += 1
                attempts.pop(video_id, None)
        if processed and args.inter_video_delay > 0 and index + 1 < len(video_ids):
            time.sleep(args.inter_video_delay)
    return done, False, failures


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    output_dir = resolve_output_dir(args)
    if args.unattended:
        args.skip_existing = True
        if args.max_429_retries < 12:
            args.max_429_retries = 12

    print(f"Mode: {args.mode} -> {output_dir}", flush=True)

    if not args.no_wait:
        wait_for_services(args.base_url)
        try:
            write_segmentation_profile(output_dir, fetch_segmentation_profile(args.base_url))
        except Exception as exc:  # noqa: BLE001
            print(f"WARN could not record segmentation profile: {exc}", file=sys.stderr)

    video_ids = load_video_list(args.video_list)
    attempts: dict[str, int] = {}
    all_failures: list[str] = []
    quota_waits = 0

    while True:
        skip_ids = {vid for vid, n in attempts.items() if n >= args.max_video_attempts}
        pending = [
            vid
            for vid in pending_video_ids(video_ids, output_dir, args.skip_existing)
            if vid not in skip_ids
        ]
        print(f"Pending: {len(pending)} / {len(video_ids)}", flush=True)
        if not pending:
            break

        if not args.no_wait:
            try:
                wait_for_services(args.base_url, timeout_sec=180.0)
            except TimeoutError as exc:
                print(f"ERROR services down: {exc}", file=sys.stderr, flush=True)
                if not args.unattended:
                    return 1
                print("SLEEP 120s waiting for Next.js / Gemini", flush=True)
                time.sleep(120)
                continue

        done, quota_hit, failures = run_pass(pending, args, output_dir, attempts)
        all_failures.extend(failures)
        if quota_hit:
            if not args.unattended:
                print(
                    "STOP daily Gemini free-tier quota exhausted",
                    file=sys.stderr,
                    flush=True,
                )
                break
            if quota_waits >= args.max_quota_waits:
                print(
                    f"STOP after {quota_waits} quota waits",
                    file=sys.stderr,
                    flush=True,
                )
                break
            quota_waits += 1
            print(
                f"SLEEP {args.quota_wait_sec:.0f}s for Gemini quota "
                f"(wait {quota_waits}/{args.max_quota_waits})",
                flush=True,
            )
            time.sleep(args.quota_wait_sec)
            continue
        if not args.unattended:
            break
        if done == 0:
            print("No progress this pass; stopping", file=sys.stderr, flush=True)
            break

    leftover = pending_video_ids(video_ids, output_dir, skip_existing=True)
    print(f"Finished with {len(video_ids) - len(leftover)} / {len(video_ids)} predictions")
    if leftover:
        print("Still missing:", file=sys.stderr)
        for video_id in leftover:
            print(f"  - {video_id}", file=sys.stderr)

    if all_failures:
        print("\nFailures:", file=sys.stderr)
        for item in all_failures:
            print(f"  - {item}", file=sys.stderr)
        return 1 if leftover else 0

    print(f"Completed {len(video_ids)} video(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
