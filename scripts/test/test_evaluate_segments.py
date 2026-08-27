#!/usr/bin/env python3
"""Unit tests for HTM-Align evaluation metrics."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

EVAL_ROOT = Path(__file__).resolve().parents[1] / "eval"
sys.path.insert(0, str(EVAL_ROOT))

from lib.metrics import (  # noqa: E402
    Interval,
    iou_at_thresholds,
    mean_iou,
    r1_start_in_gt,
    sample_video_ids,
)


class EvaluateSegmentsTests(unittest.TestCase):
    def test_r1_start_in_gt(self) -> None:
        predictions = [Interval(10.0, 20.0), Interval(25.0, 35.0)]
        ground_truth = [
            Interval(8.0, 15.0),
            Interval(30.0, 40.0),
            Interval(50.0, 60.0),
        ]
        self.assertAlmostEqual(r1_start_in_gt(predictions, ground_truth), 1 / 3)

    def test_mean_iou_perfect_match(self) -> None:
        intervals = [Interval(0.0, 2.0), Interval(2.0, 4.0)]
        self.assertAlmostEqual(mean_iou(intervals, intervals), 1.0)

    def test_iou_at_thresholds(self) -> None:
        intervals = [Interval(0.0, 2.0), Interval(2.0, 4.0)]
        metrics = iou_at_thresholds(intervals, intervals)
        self.assertAlmostEqual(metrics["iou_at_0.5"], 1.0)

    def test_sample_video_ids_reproducible(self) -> None:
        ids = [f"video_{index}" for index in range(20)]
        first, first_meta = sample_video_ids(ids, sample_size=5, seed=42)
        second, second_meta = sample_video_ids(ids, sample_size=5, seed=42)
        self.assertEqual(first, second)
        self.assertEqual(first_meta, second_meta)
        self.assertEqual(len(first), 5)

    def test_sample_video_size_zero_uses_all(self) -> None:
        ids = ["a", "b", "c"]
        sampled, meta = sample_video_ids(ids, sample_size=0, seed=1)
        self.assertEqual(sampled, ids)
        self.assertIsNone(meta)


if __name__ == "__main__":
    unittest.main()
