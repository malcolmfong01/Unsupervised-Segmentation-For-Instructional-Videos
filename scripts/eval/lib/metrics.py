"""HTM-Align segmentation metrics: R@1 and temporal IoU."""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Any

try:
    from scipy.optimize import linear_sum_assignment
except ImportError:  # pragma: no cover
    linear_sum_assignment = None

DEFAULT_IOU_THRESHOLDS = (0.1, 0.3, 0.5)


@dataclass(frozen=True)
class Interval:
    start: float
    end: float
    label: str = ""

    @property
    def duration(self) -> float:
        return max(0.0, self.end - self.start)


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
    hits = sum(
        1
        for gt in ground_truth
        if any(gt.start <= start <= gt.end for start in pred_starts)
    )
    return hits / len(ground_truth)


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
    return {
        f"iou_at_{threshold:g}": sum(
            1
            for gt_idx in range(len(ground_truth))
            if matched_gt_scores.get(gt_idx, 0.0) > threshold
        )
        / len(ground_truth)
        for threshold in thresholds
    }


def mean_iou(predictions: list[Interval], ground_truth: list[Interval]) -> float:
    if not ground_truth:
        return 0.0

    matches = match_segments_hungarian(predictions, ground_truth)
    total = sum(score for _, _, score in matches)
    return total / len(ground_truth)


def evaluate_video(
    predictions: list[Interval],
    ground_truth: list[Interval],
) -> dict[str, Any]:
    return {
        "num_predicted": len(predictions),
        "num_ground_truth": len(ground_truth),
        "r1": r1_start_in_gt(predictions, ground_truth),
        "mean_iou": mean_iou(predictions, ground_truth),
        **iou_at_thresholds(predictions, ground_truth),
    }


def aggregate_results(
    rows: list[dict[str, Any]], sample_meta: dict[str, Any] | None = None
) -> dict[str, Any]:
    if not rows:
        summary: dict[str, Any] = {"video_count": 0}
        if sample_meta:
            summary.update(sample_meta)
        return summary

    summary: dict[str, Any] = {"video_count": len(rows)}
    if sample_meta:
        summary.update(sample_meta)

    metric_keys = ("r1", "mean_iou", "iou_at_0.1", "iou_at_0.3", "iou_at_0.5")
    for key in metric_keys:
        values = [float(row[key]) for row in rows if key in row]
        if values:
            summary[f"avg_{key}"] = sum(values) / len(values)

    if any("r1" in row for row in rows):
        r1_values = [row["r1"] for row in rows if "r1" in row]
        summary["avg_r1"] = sum(r1_values) / len(r1_values)

    return summary


def sample_video_ids(
    video_ids: list[str],
    sample_size: int | None,
    seed: int,
) -> tuple[list[str], dict[str, Any] | None]:
    if sample_size is None or sample_size <= 0 or sample_size >= len(video_ids):
        return video_ids, None

    rng = random.Random(seed)
    sampled = sorted(rng.sample(video_ids, sample_size))
    return sampled, {
        "sample_size": sample_size,
        "seed": seed,
        "eligible_video_count": len(video_ids),
        "sampled_video_ids": sampled,
    }
