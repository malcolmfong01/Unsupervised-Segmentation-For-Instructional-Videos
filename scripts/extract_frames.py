#!/usr/bin/env python3
"""Extract one frame per second from a video (1 FPS)."""

import argparse
from pathlib import Path

import cv2


def extract_frames(video_path: str, output_dir: str) -> int:
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    count = 0
    vidcap = cv2.VideoCapture(video_path)
    success = True

    while success:
        vidcap.set(cv2.CAP_PROP_POS_MSEC, count * 1000)
        success, image = vidcap.read()
        if not success:
            break
        if image is not None:
            cv2.imwrite(str(out / f"frame{count}.jpg"), image)
            count += 1

    vidcap.release()
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract 1 FPS frames from video")
    parser.add_argument("video", help="Input video path")
    parser.add_argument(
        "-o",
        "--output",
        default="frames",
        help="Output directory for JPEG frames",
    )
    args = parser.parse_args()
    n = extract_frames(args.video, args.output)
    print(f"Extracted {n} frames to {args.output}")


if __name__ == "__main__":
    main()
