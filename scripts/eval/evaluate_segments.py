#!/usr/bin/env python3
"""Score HTM-Align segment predictions against ground truth (R@1 and IoU)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lib.common import (
    DEFAULT_HTM_GT_DIR,
    DEFAULT_HTM_PREDICTIONS_DIR,
    DEFAULT_HTM_SAMPLE_SPLIT,
    load_video_list,
)
from lib.io import (
    load_ground_truth_json,
    load_predictions,
    list_prediction_video_ids,
    resolve_ground_truth_path,
    resolve_prediction_path,
)
from lib.metrics import evaluate_video, sample_video_ids
from lib.reports import format_row_log, write_outputs


def collect_video_ids(
    predictions_dir: Path,
    ground_truth_dir: Path,
    video_list_path: Path | None,
    sample_size: int,
    seed: int,
) -> tuple[list[str], dict[str, Any] | None]:
    if video_list_path:
        candidate_ids = load_video_list(video_list_path)
    else:
        candidate_ids = list_prediction_video_ids(predictions_dir)

    eligible: list[str] = []
    for video_id in candidate_ids:
        try:
            resolve_prediction_path(predictions_dir, video_id)
        except FileNotFoundError:
            print(f"SKIP {video_id} (no predictions)")
            continue

        if resolve_ground_truth_path(ground_truth_dir, video_id) is None:
            print(f"SKIP {video_id} (no ground truth)")
            continue

        eligible.append(video_id)

    if not eligible:
        raise SystemExit("No eligible videos with both predictions and ground truth.")

    return sample_video_ids(eligible, sample_size, seed)


def run_evaluation(args: argparse.Namespace) -> int:
    predictions_dir = Path(args.predictions)
    ground_truth_dir = Path(args.ground_truth)
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    video_list_path = Path(args.video_list) if args.video_list else None
    video_ids, sample_meta = collect_video_ids(
        predictions_dir,
        ground_truth_dir,
        video_list_path,
        args.sample_size,
        args.seed,
    )

    if sample_meta:
        print(
            f"Sampled {sample_meta['sample_size']} of "
            f"{sample_meta['eligible_video_count']} eligible videos "
            f"(seed={sample_meta['seed']})"
        )

    rows: list[dict[str, Any]] = []
    for video_id in video_ids:
        predictions = load_predictions(
            resolve_prediction_path(predictions_dir, video_id)
        )
        ground_truth = load_ground_truth_json(
            resolve_ground_truth_path(ground_truth_dir, video_id)  # type: ignore[arg-type]
        )
        row = {"video_id": video_id, **evaluate_video(predictions, ground_truth)}
        rows.append(row)
        print(format_row_log(row))

    write_outputs(
        output_dir,
        rows,
        sample_meta=sample_meta,
        predictions_dir=predictions_dir,
    )
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--predictions",
        type=Path,
        default=DEFAULT_HTM_PREDICTIONS_DIR,
        help="Directory of {videoId}_segments.json files",
    )
    parser.add_argument(
        "--ground-truth",
        type=Path,
        default=DEFAULT_HTM_GT_DIR,
        help="Directory of per-video GT JSON files",
    )
    parser.add_argument(
        "--video-list",
        type=Path,
        default=DEFAULT_HTM_SAMPLE_SPLIT,
        help="Newline-separated video IDs to evaluate",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_HTM_PREDICTIONS_DIR.parent,
        help="Directory for metrics.csv and summary.json",
    )
    parser.add_argument(
        "--sample-size",
        type=int,
        default=0,
        help="Randomly subsample eligible videos (0 = use full --video-list)",
    )
    parser.add_argument("--seed", type=int, default=42, help="Random seed for --sample-size")
    return parser


def main() -> int:
    return run_evaluation(build_parser().parse_args())


if __name__ == "__main__":
    raise SystemExit(main())
