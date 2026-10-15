#!/usr/bin/env python3
"""Numbers added to the final report after the panel review.

Everything is computed from stored predictions and annotations with the project's own
scorer (scripts/eval/lib); no model is called and nothing is written.
"""

from __future__ import annotations

import json
import statistics
import subprocess
import sys
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "eval"))

from lib.io import (  # noqa: E402
    load_ground_truth_json,
    load_predictions,
    parse_timestamp_range,
    resolve_ground_truth_path,
    resolve_prediction_path,
)
from lib.metrics import Interval, evaluate_video  # noqa: E402
from plot_fyp_figures import bootstrap  # noqa: E402

RESULTS = ROOT / "results" / "htm_align"
GROUND_TRUTH_DIR = ROOT / "data" / "htm_align" / "gt"
VIDEO_DIR = ROOT / "data" / "htm_align" / "videos"
ANNOTATIONS = ROOT / "data" / "htm_align" / "htm_align.json"
SAMPLE_40 = ROOT / "data" / "htm_align" / "splits" / "sample_40.txt"

FORTY_VIDEO_PREDICTIONS = RESULTS / "predictions_refined"
ABLATION = RESULTS / "ablation_e0c56a3"
BEFORE_REFINEMENT = ABLATION / "predictions_gemini_grouped"
AFTER_REFINEMENT = ABLATION / "predictions_boundary_edit"
LARGE_MOVES_PUT_BACK = ABLATION / "predictions_boundary_clamped"

GRID_STEP_SECONDS = (10, 7, 5)
END_EXTENSIONS_SECONDS = (2, 3)
DEVELOPMENT_VIDEO_COUNT = 10


@dataclass(frozen=True)
class Scores:
    start_hit_rate: float
    overlap_above_half: float
    average_overlap: float
    predicted_per_marked: float


def read_video_list(path: Path) -> list[str]:
    return [line.strip() for line in path.read_text().splitlines() if line.strip() and not line.startswith("#")]


VIDEOS = read_video_list(SAMPLE_40)
FIRST_TEN = VIDEOS[:DEVELOPMENT_VIDEO_COUNT]


@lru_cache(maxsize=None)
def ground_truth(video_id: str) -> tuple[Interval, ...]:
    return tuple(load_ground_truth_json(resolve_ground_truth_path(GROUND_TRUTH_DIR, video_id)))


def predictions(folder: Path, video_id: str) -> list[Interval]:
    return load_predictions(resolve_prediction_path(folder, video_id))


@lru_cache(maxsize=None)
def video_duration(video_id: str) -> float:
    output = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
        str(VIDEO_DIR / f"{video_id}.mp4"),
    ])
    return float(output.strip())


def score(step_lists: dict[str, list[Interval]]) -> Scores:
    rows = [evaluate_video(steps, list(ground_truth(video_id))) for video_id, steps in step_lists.items()]
    count = len(rows)
    return Scores(
        start_hit_rate=sum(r["r1"] for r in rows) / count,
        overlap_above_half=sum(r["iou_at_0.5"] for r in rows) / count,
        average_overlap=sum(r["mean_iou"] for r in rows) / count,
        predicted_per_marked=sum(r["num_predicted"] / r["num_ground_truth"] for r in rows) / count,
    )


def per_video(folder: Path, videos: list[str]) -> dict[str, dict]:
    return {v: evaluate_video(predictions(folder, v), list(ground_truth(v))) for v in videos}


# ---------------------------------------------------------------- simple step lists


def evenly_spaced_cuts(steps: list[Interval]) -> list[Interval]:
    """Same number of steps as the pipeline, equal length, over the span the pipeline covers."""
    start = min(s.start for s in steps)
    end = max(s.end for s in steps)
    width = (end - start) / len(steps)
    return [Interval(start + i * width, start + (i + 1) * width) for i in range(len(steps))]


def fixed_grid(video_id: str, step_seconds: float) -> list[Interval]:
    duration = video_duration(video_id)
    count = int(duration // step_seconds) + 1
    return [
        Interval(i * step_seconds, min((i + 1) * step_seconds, duration))
        for i in range(count)
        if i * step_seconds < duration
    ]


def simple_step_lists() -> dict[str, Scores]:
    pipeline = {v: predictions(FORTY_VIDEO_PREDICTIONS, v) for v in VIDEOS}
    table = {"pipeline": score(pipeline), "even": score({v: evenly_spaced_cuts(s) for v, s in pipeline.items()})}
    for step in GRID_STEP_SECONDS:
        table[f"grid_{step}"] = score({v: fixed_grid(v, step) for v in VIDEOS})
    return table


def pipeline_minus_baselines(metric: str = "iou_at_0.5") -> dict[str, dict[str, float]]:
    """Per-video pipeline score minus each simple step list, resampled like the report's other ranges."""
    pipeline = {v: predictions(FORTY_VIDEO_PREDICTIONS, v) for v in VIDEOS}
    baselines = {
        "even": {v: evenly_spaced_cuts(s) for v, s in pipeline.items()},
        **{f"grid_{step}": {v: fixed_grid(v, step) for v in VIDEOS} for step in GRID_STEP_SECONDS},
    }
    pipeline_scores = np.array([evaluate_video(pipeline[v], list(ground_truth(v)))[metric] for v in VIDEOS])
    return {
        name: bootstrap(pipeline_scores - np.array(
            [evaluate_video(steps[v], list(ground_truth(v)))[metric] for v in VIDEOS]
        ))
        for name, steps in baselines.items()
    }


# ---------------------------------------------------------------- refinement checks


def end_extension_scores() -> dict[int, Scores]:
    return {
        seconds: score({
            v: [Interval(s.start, s.end + seconds) for s in predictions(BEFORE_REFINEMENT, v)]
            for v in FIRST_TEN
        })
        for seconds in END_EXTENSIONS_SECONDS
    }


def average_boundary_moves() -> tuple[float, float]:
    start_moves, end_moves = [], []
    for video_id in FIRST_TEN:
        before = predictions(BEFORE_REFINEMENT, video_id)
        after = predictions(AFTER_REFINEMENT, video_id)
        for old, new in zip(before, after, strict=True):
            start_moves.append(new.start - old.start)
            end_moves.append(new.end - old.end)
    return statistics.mean(start_moves), statistics.mean(end_moves)


def refinement_seconds_per_video() -> list[int]:
    run = json.loads((AFTER_REFINEMENT / "run.json").read_text())
    return [video["elapsed_sec"] for video in run["videos"]]


# ---------------------------------------------------------------- 40-video details


def pooled_start_hit_rate() -> float:
    rows = per_video(FORTY_VIDEO_PREDICTIONS, VIDEOS).values()
    hits = sum(round(r["r1"] * r["num_ground_truth"]) for r in rows)
    return hits / sum(r["num_ground_truth"] for r in rows)


def overlap_thresholds() -> dict[str, float]:
    rows = per_video(FORTY_VIDEO_PREDICTIONS, VIDEOS).values()
    return {key: sum(r[key] for r in rows) / len(rows) for key in ("iou_at_0.1", "iou_at_0.3", "mean_iou")}


def failure_patterns() -> dict[str, list[int]]:
    rows = per_video(FORTY_VIDEO_PREDICTIONS, VIDEOS)
    numbered = {VIDEOS.index(v) + 1: r for v, r in rows.items()}
    ratio = {n: r["num_predicted"] / r["num_ground_truth"] for n, r in numbered.items()}
    return {
        "four_or_more": sorted(n for n in numbered if ratio[n] >= 4),
        "fewer_than_marked": sorted(n for n in numbered if ratio[n] < 1),
        "high_hit_low_overlap": sorted(
            n for n, r in numbered.items() if r["r1"] >= 0.6 and r["iou_at_0.5"] < 0.5
        ),
        "near_right_count": sorted(n for n in numbered if 0.8 <= ratio[n] <= 1.5),
        "near_right_count_low_overlap": sorted(
            n for n, r in numbered.items() if 0.8 <= ratio[n] <= 1.5 and r["iou_at_0.5"] < 0.3
        ),
    }


def most_predicted_steps() -> int:
    return max(r["num_predicted"] for r in per_video(FORTY_VIDEO_PREDICTIONS, VIDEOS).values())


def marked_sentence_share() -> tuple[int, int]:
    annotations = json.loads(ANNOTATIONS.read_text())
    marked = total = 0
    for video_id in VIDEOS:
        for alignable, *_ in annotations[video_id]:
            total += 1
            marked += int(alignable)
    return marked, total


def september_versus_october() -> dict[str, Scores]:
    return {
        "september": score({v: predictions(FORTY_VIDEO_PREDICTIONS, v) for v in FIRST_TEN}),
        "october": score({v: predictions(AFTER_REFINEMENT, v) for v in FIRST_TEN}),
        "put_back": score({v: predictions(LARGE_MOVES_PUT_BACK, v) for v in FIRST_TEN}),
        "before": score({v: predictions(BEFORE_REFINEMENT, v) for v in FIRST_TEN}),
    }


def step_counts(video_number: int) -> tuple[int, int]:
    video_id = VIDEOS[video_number - 1]
    return len(predictions(FORTY_VIDEO_PREDICTIONS, video_id)), len(predictions(BEFORE_REFINEMENT, video_id))


def held_out_scores() -> Scores:
    return score({v: predictions(FORTY_VIDEO_PREDICTIONS, v) for v in VIDEOS[DEVELOPMENT_VIDEO_COUNT:]})


def last_step_and_last_marked_end(video_number: int) -> tuple[str, float]:
    video_id = VIDEOS[video_number - 1]
    segments = json.loads(resolve_prediction_path(FORTY_VIDEO_PREDICTIONS, video_id).read_text())
    return segments[-1]["Timestamps"], max(g.end for g in ground_truth(video_id))


def unchanged_after_parsing() -> int:
    """Timestamp strings that changed in text but give the same start and end once parsed."""
    same = 0
    for video_id in FIRST_TEN:
        before = json.loads(resolve_prediction_path(BEFORE_REFINEMENT, video_id).read_text())
        after = json.loads(resolve_prediction_path(AFTER_REFINEMENT, video_id).read_text())
        for old, new in zip(before, after, strict=True):
            if old["Timestamps"] != new["Timestamps"]:
                same += parse_timestamp_range(old["Timestamps"]) == parse_timestamp_range(new["Timestamps"])
    return same


def collect() -> dict:
    seconds = refinement_seconds_per_video()
    start_move, end_move = average_boundary_moves()
    return {
        "simple": simple_step_lists(),
        "pipeline_minus_baselines": pipeline_minus_baselines(),
        "extensions": end_extension_scores(),
        "runs": september_versus_october(),
        "held_out": held_out_scores(),
        "pooled_start_hit": pooled_start_hit_rate(),
        "thresholds": overlap_thresholds(),
        "patterns": failure_patterns(),
        "marked_sentences": marked_sentence_share(),
        "most_predicted_steps": most_predicted_steps(),
        "video1_counts": step_counts(1),
        "video3_counts": step_counts(3),
        "video1_last": last_step_and_last_marked_end(1),
        "video3_last": last_step_and_last_marked_end(3),
        "refine_seconds": (min(seconds), max(seconds), sum(seconds) / len(seconds)),
        "moves": (start_move, end_move),
        "unchanged_after_parsing": unchanged_after_parsing(),
    }


if __name__ == "__main__":
    for key, value in collect().items():
        print(f"{key}: {value}")
