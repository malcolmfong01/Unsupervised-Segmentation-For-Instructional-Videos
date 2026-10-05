#!/usr/bin/env python3
"""Score HTM-Align segment predictions against ground truth (R@1 and IoU)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from lib.common import (
    DEFAULT_HTM_EVAL_DIR,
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


ABLATION_MODES = [
    ("A", "vision-only", "predictions_vision_only", "Vision only (no ASR)"),
    ("B", "vision-text", "predictions_vision_text", "Vision + text (no timing)"),
    ("C", "heuristic", "predictions_heuristic", "ASR heuristic grouping"),
    ("D", "gemini-grouped", "predictions_gemini_grouped", "ASR + Gemini grouping"),
    ("E", "full-refined", "predictions_refined", "ASR + Gemini + boundary refinement"),
]


def run_ablation(args: argparse.Namespace) -> int:
    from lib.common import REPO_ROOT

    results_root = REPO_ROOT / "results" / "htm_align"
    ground_truth_dir = Path(args.ground_truth)
    video_list_path = Path(args.video_list) if args.video_list else None

    rows_by_mode: list[tuple[str, str, str, dict[str, float]]] = []

    for row_label, mode_name, dir_name, description in ABLATION_MODES:
        pred_dir = results_root / dir_name
        if not pred_dir.exists():
            print(f"SKIP Row {row_label} ({mode_name}): {pred_dir} not found")
            continue

        try:
            video_ids, _ = collect_video_ids(
                pred_dir, ground_truth_dir, video_list_path, args.sample_size, args.seed
            )
        except SystemExit:
            print(f"SKIP Row {row_label} ({mode_name}): no eligible videos")
            continue

        video_metrics = []
        for video_id in video_ids:
            predictions = load_predictions(resolve_prediction_path(pred_dir, video_id))
            gt_path = resolve_ground_truth_path(ground_truth_dir, video_id)
            ground_truth = load_ground_truth_json(gt_path)  # type: ignore[arg-type]
            video_metrics.append(evaluate_video(predictions, ground_truth))

        n = len(video_metrics)
        avg = {}
        for key in video_metrics[0]:
            avg[key] = sum(m[key] for m in video_metrics) / n

        rows_by_mode.append((row_label, mode_name, description, avg))
        print(f"Row {row_label} ({mode_name}, n={n}): R@1={avg['r1']:.3f} mIoU={avg['mean_iou']:.3f}")

    if not rows_by_mode:
        print("No ablation data found.", file=sys.stderr)
        return 1

    header = f"{'Row':<4} {'Mode':<16} {'R@1':>5} {'mIoU':>5} {'IoU@.1':>6} {'IoU@.3':>6} {'IoU@.5':>6} Description"
    sep = "-" * len(header)
    lines = [header, sep]
    for row_label, mode_name, description, avg in rows_by_mode:
        lines.append(
            f"{row_label:<4} {mode_name:<16} "
            f"{avg['r1']:.3f} "
            f"{avg['mean_iou']:.3f} "
            f"{avg.get('iou_at_0.1', 0):.3f}  "
            f"{avg.get('iou_at_0.3', 0):.3f}  "
            f"{avg.get('iou_at_0.5', 0):.3f}  "
            f"{description}"
        )

    report = "\n".join(lines)
    print(f"\n{report}")

    out_path = results_root / "ablation_report.md"
    out_path.write_text(f"# Ablation Table\n\n```\n{report}\n```\n", encoding="utf-8")
    print(f"\nWrote {out_path}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--ablation",
        action="store_true",
        help="Evaluate all mode directories and produce a comparison table",
    )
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
        default=DEFAULT_HTM_EVAL_DIR,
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
    args = build_parser().parse_args()
    if args.ablation:
        return run_ablation(args)
    return run_evaluation(args)


if __name__ == "__main__":
    raise SystemExit(main())
