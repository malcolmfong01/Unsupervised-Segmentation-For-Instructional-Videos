#!/usr/bin/env python3
"""Detect scenes with PySceneDetect and export scene clips."""

import argparse
from pathlib import Path

import cv2
from scenedetect import AdaptiveDetector, ContentDetector, detect


def split_video(video_path: str, output_path: str, detector: str) -> int:
    out = Path(output_path)
    out.mkdir(parents=True, exist_ok=True)

    det = AdaptiveDetector() if detector == "adaptive" else ContentDetector()
    scene_list = detect(video_path, det)

    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")

    for i, scene in enumerate(scene_list):
        start_time = scene[0].get_seconds()
        end_time = scene[1].get_seconds()
        writer = cv2.VideoWriter(
            str(out / f"scene_{i + 1}.mp4"), fourcc, fps, (width, height)
        )
        cap.set(cv2.CAP_PROP_POS_MSEC, start_time * 1000)
        while cap.get(cv2.CAP_PROP_POS_MSEC) / 1000 < end_time:
            ret, frame = cap.read()
            if not ret:
                break
            writer.write(frame)
        writer.release()

    cap.release()
    print(f"Video split into {len(scene_list)} scenes")
    return len(scene_list)


def main() -> None:
    parser = argparse.ArgumentParser(description="PySceneDetect scene splitting")
    parser.add_argument("video", help="Input video path")
    parser.add_argument(
        "-o", "--output", default="output_scenes", help="Output directory"
    )
    parser.add_argument(
        "--detector",
        choices=["content", "adaptive"],
        default="content",
        help="Scene detector algorithm",
    )
    args = parser.parse_args()
    split_video(args.video, args.output, args.detector)


if __name__ == "__main__":
    main()
