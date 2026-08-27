#!/usr/bin/env python3
"""Score segment predictions against ground truth (Tier A count / Tier B R@1 + IoU)."""

from __future__ import annotations

import argparse
import csv
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

try:
    from scipy.optimize import linear_sum_assignment
except ImportError:  # pragma: no cover
    linear_sum_assignment = None

TIMESTAMP_RANGE_RE = re.compile(r"^(\d+:\d{2})-(\d+:\d{2})$")
GT_LINE_RE = re.compile(
    r"^(\d+:\d{2})-(\d+:\d{2})\s*-\s*(.+)$", re.MULTILINE
)
DEFAULT_IOU_THRESHOLDS = (0.1, 0.3, 0.5)


@dataclass(frozen=True)
class Interval:
    start: float
    end: float
    label: str = ""

    @property
    def duration(self) -> float:
        return max(0.0, self.end - self.start)


def convert_to_seconds(timestamp: str) -> float:
    minutes, seconds = timestamp.split(":")
    return int(minutes) * 60 + float(seconds)


def parse_timestamp_range(value: str) -> tuple[float, float]:
    match = TIMESTAMP_RANGE_RE.match(value.strip())
    if not match:
        raise ValueError(f"Invalid timestamp range: {value!r}")
    return convert_to_seconds(match.group(1)), convert_to_seconds(match.group(2))


def load_predictions(path: Path) -> list[Interval]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"Predictions must be a JSON array: {path}")

    intervals: list[Interval] = []
    for item in data:
        if not isinstance(item, dict) or "Timestamps" not in item:
            raise ValueError(f"Invalid prediction segment in {path}")
        start, end = parse_timestamp_range(str(item["Timestamps"]))
        intervals.append(
            Interval(start=start, end=end, label=str(item.get("Title", "")))
        )
    return intervals


def load_ground_truth_json(path: Path) -> list[Interval]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"Ground truth must be a JSON array: {path}")

    intervals: list[Interval] = []
    for item in data:
        if not isinstance(item, dict):
            raise ValueError(f"Invalid ground truth entry in {path}")
        intervals.append(
            Interval(
                start=float(item["start"]),
                end=float(item["end"]),
                label=str(item.get("label", "")),
            )
        )
    return intervals


def load_ground_truth_txt(path: Path, section: str = "Actual Content") -> list[Interval]:
    text = path.read_text(encoding="utf-8")
    if section not in text:
        raise ValueError(f"Section {section!r} not found in {path}")

    part = text.split(section, 1)[1]
    intervals: list[Interval] = []
    for match in GT_LINE_RE.finditer(part):
        start, end = parse_timestamp_range(f"{match.group(1)}-{match.group(2)}")
        intervals.append(Interval(start=start, end=end, label=match.group(3).strip()))
    return intervals


def temporal_iou(a: Interval, b: Interval) -> float:
    intersection_start = max(a.start, b.start)
    intersection_end = min(a.end, b.end)
    intersection = max(0.0, intersection_end - intersection_start)
    union = a.duration + b.duration - intersection
    if union <= 0:
        return 0.0
    return intersection / union


def r1_start_in_gt(predictions: list[Interval], ground_truth: list[Interval]) -> float:
    if not ground_truth:
        return 0.0

    pred_starts = [pred.start for pred in predictions]
    hits = 0
    for gt in ground_truth:
        if any(gt.start <= start <= gt.end for start in pred_starts):
            hits += 1
    return hits / len(ground_truth)


def count_accuracy(manual_count: int, predicted_count: int) -> float:
    if manual_count <= 0:
        return 0.0
    return max(0.0, 1.0 - abs(manual_count - predicted_count) / manual_count)


def match_segments_hungarian(
    predictions: list[Interval], ground_truth: list[Interval]
) -> list[tuple[int, int, float]]:
    if not predictions or not ground_truth:
        return []

    if linear_sum_assignment is None:
        raise RuntimeError(
            "scipy is required for IoU matching. Install with: pip install scipy"
        )

    matrix = [
        [temporal_iou(pred, gt) for gt in ground_truth] for pred in predictions
    ]
    row_ind, col_ind = linear_sum_assignment(
        [[-score for score in row] for row in matrix]
    )
    return [
        (int(row), int(col), matrix[int(row)][int(col)])
        for row, col in zip(row_ind, col_ind)
    ]


def iou_at_thresholds(
    predictions: list[Interval],
    ground_truth: list[Interval],
    thresholds: tuple[float, ...] = DEFAULT_IOU_THRESHOLDS,
) -> dict[str, float]:
    if not ground_truth:
        return {f"iou_at_{threshold:g}": 0.0 for threshold in thresholds}

    matches = match_segments_hungarian(predictions, ground_truth)
    matched_gt_scores = {col: score for _, col, score in matches}
    scores: dict[str, float] = {}

    for threshold in thresholds:
        hits = sum(
            1
            for gt_idx in range(len(ground_truth))
            if matched_gt_scores.get(gt_idx, 0.0) > threshold
        )
        scores[f"iou_at_{threshold:g}"] = hits / len(ground_truth)

    return scores


def mean_iou(predictions: list[Interval], ground_truth: list[Interval]) -> float:
    if not ground_truth:
        return 0.0

    matches = match_segments_hungarian(predictions, ground_truth)
    matched_gt = {col for _, col, _ in matches}
    total = sum(score for _, _, score in matches)
    return total / len(ground_truth)


def evaluate_video(
    predictions: list[Interval],
    ground_truth: list[Interval] | None = None,
    manual_count: int | None = None,
    mode: str = "full",
) -> dict[str, Any]:
    result: dict[str, Any] = {
        "num_predicted": len(predictions),
        "num_ground_truth": len(ground_truth or []),
    }

    if manual_count is not None:
        result["manual_step_count"] = manual_count
        result["count_accuracy"] = count_accuracy(manual_count, len(predictions))

    if ground_truth and mode in {"full", "temporal"}:
        result["r1"] = r1_start_in_gt(predictions, ground_truth)
        result["mean_iou"] = mean_iou(predictions, ground_truth)
        result.update(iou_at_thresholds(predictions, ground_truth))

    return result


def aggregate_results(rows: list[dict[str, Any]]) -> dict[str, Any]:
    if not rows:
        return {"video_count": 0}

    summary: dict[str, Any] = {"video_count": len(rows)}

    numeric_keys = {
        key
        for row in rows
        for key, value in row.items()
        if isinstance(value, (int, float)) and key not in {"num_predicted", "num_ground_truth", "manual_step_count"}
    }
    for key in sorted(numeric_keys):
        values = [float(row[key]) for row in rows if key in row]
        if values:
            summary[f"avg_{key}"] = sum(values) / len(values)

    if any("r1" in row for row in rows):
        r1_values = [row["r1"] for row in rows if "r1" in row]
        summary["avg_r1"] = sum(r1_values) / len(r1_values)
        summary["avg_at_r1"] = summary["avg_r1"]

    return summary


def resolve_prediction_path(predictions_dir: Path, video_id: str) -> Path:
    candidates = [
        predictions_dir / f"{video_id}_segments.json",
        predictions_dir / f"{video_id}.json",
        predictions_dir / video_id,
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise FileNotFoundError(f"No predictions found for {video_id} in {predictions_dir}")


def resolve_ground_truth_path(ground_truth_dir: Path, video_id: str) -> Path | None:
    candidates = [
        ground_truth_dir / f"{video_id}.json",
        ground_truth_dir / f"{video_id}_gt.json",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


def load_manifest(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("Manifest must be a JSON array")
    return data


def run_count_mode(args: argparse.Namespace) -> int:
    manifest = load_manifest(Path(args.manifest))
    predictions_dir = Path(args.predictions)
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    rows: list[dict[str, Any]] = []
    for entry in manifest:
        video_id = entry["videoId"]
        try:
            pred_path = resolve_prediction_path(predictions_dir, video_id)
        except FileNotFoundError:
            print(f"SKIP {video_id} (no predictions)")
            continue
        predictions = load_predictions(pred_path)
        row = {
            "video_id": video_id,
            **evaluate_video(
                predictions,
                manual_count=int(entry["manualStepCount"]),
                mode="count",
            ),
        }
        rows.append(row)
        print(
            f"{video_id}: count_accuracy={row['count_accuracy']:.3f} "
            f"({row['num_predicted']}/{row['manual_step_count']})"
        )

    write_outputs(output_dir, rows)
    return 0


def run_full_mode(args: argparse.Namespace) -> int:
    predictions_dir = Path(args.predictions)
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    video_ids: list[str]
    manifest_by_id: dict[str, dict[str, Any]] = {}

    if args.manifest:
        manifest = load_manifest(Path(args.manifest))
        manifest_by_id = {entry["videoId"]: entry for entry in manifest}
        video_ids = [entry["videoId"] for entry in manifest]
    elif args.video_list:
        video_ids = [
            line.strip()
            for line in Path(args.video_list).read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        ]
    else:
        video_ids = sorted(
            path.name.replace("_segments.json", "").replace(".json", "")
            for path in predictions_dir.glob("*")
            if path.suffix == ".json"
        )

    ground_truth_dir = Path(args.ground_truth) if args.ground_truth else None
    rows: list[dict[str, Any]] = []

    for video_id in video_ids:
        pred_path = resolve_prediction_path(predictions_dir, video_id)
        predictions = load_predictions(pred_path)

        ground_truth: list[Interval] | None = None
        manual_count: int | None = None

        entry = manifest_by_id.get(video_id)
        if entry:
            manual_count = int(entry.get("manualStepCount", 0)) or None
            gt_file = entry.get("groundTruthFile")
            if gt_file:
                ground_truth = load_ground_truth_json(Path(gt_file))
        elif ground_truth_dir:
            gt_path = resolve_ground_truth_path(ground_truth_dir, video_id)
            if gt_path:
                ground_truth = load_ground_truth_json(gt_path)

        if args.ground_truth_file and video_id in {
            Path(args.ground_truth_file).stem.replace("_gt", "")
        }:
            ground_truth = load_ground_truth_json(Path(args.ground_truth_file))

        row = {
            "video_id": video_id,
            **evaluate_video(
                predictions,
                ground_truth=ground_truth,
                manual_count=manual_count,
                mode=args.mode,
            ),
        }
        rows.append(row)
        parts = [f"{video_id}:"]
        if "count_accuracy" in row:
            parts.append(f"count={row['count_accuracy']:.3f}")
        if "r1" in row:
            parts.append(f"r1={row['r1']:.3f}")
        if "mean_iou" in row:
            parts.append(f"mean_iou={row['mean_iou']:.3f}")
        print(" ".join(parts))

    write_outputs(output_dir, rows)
    return 0


def write_outputs(output_dir: Path, rows: list[dict[str, Any]]) -> None:
    metrics_path = output_dir / "metrics.csv"
    fieldnames = sorted({key for row in rows for key in row})
    with metrics_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    summary = aggregate_results(rows)
    summary_path = output_dir / "summary.json"
    summary_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Wrote {metrics_path}")
    print(f"Wrote {summary_path}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--predictions", required=True, help="Predictions file or directory")
    parser.add_argument("--output", required=True, help="Directory for metrics.csv and summary.json")
    parser.add_argument(
        "--mode",
        choices=("count", "full", "temporal"),
        default="full",
        help="count = segment-count accuracy only; full/temporal = R@1 + IoU when GT exists",
    )
    parser.add_argument("--manifest", help="Tier A manifest.json for count + optional temporal GT")
    parser.add_argument("--ground-truth", help="Directory of per-video GT JSON files")
    parser.add_argument("--ground-truth-file", help="Single GT JSON file (one-video eval)")
    parser.add_argument("--video-list", help="Newline-separated video IDs to evaluate")
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    predictions_path = Path(args.predictions)
    if args.mode == "count":
        if not args.manifest:
            parser.error("--manifest is required for count mode")
        return run_count_mode(args)

    if predictions_path.is_file():
        predictions = load_predictions(predictions_path)
        ground_truth = None
        if args.ground_truth_file:
            ground_truth = load_ground_truth_json(Path(args.ground_truth_file))
        elif args.ground_truth:
            ground_truth = load_ground_truth_json(Path(args.ground_truth))
        row = evaluate_video(predictions, ground_truth=ground_truth, mode=args.mode)
        output_dir = Path(args.output)
        output_dir.mkdir(parents=True, exist_ok=True)
        write_outputs(output_dir, [row])
        return 0

    return run_full_mode(args)


if __name__ == "__main__":
    raise SystemExit(main())
