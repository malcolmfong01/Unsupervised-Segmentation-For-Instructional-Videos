"""Load predictions and ground truth for evaluation."""

from __future__ import annotations

import json
import re
from pathlib import Path

from .metrics import Interval

TIMESTAMP_RANGE_RE = re.compile(r"^(\d+:\d{2})-(\d+:\d{2})$")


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
    for name in (f"{video_id}.json", f"{video_id}_gt.json"):
        candidate = ground_truth_dir / name
        if candidate.is_file():
            return candidate
    return None


def list_prediction_video_ids(predictions_dir: Path) -> list[str]:
    return sorted(
        path.name.replace("_segments.json", "").replace(".json", "")
        for path in predictions_dir.glob("*.json")
        if path.name != "segmentation_profile.json"
    )


def load_segmentation_profile(predictions_dir: Path | None) -> dict | None:
    if predictions_dir is None:
        return None
    profile_path = predictions_dir / "segmentation_profile.json"
    if not profile_path.is_file():
        return None
    return json.loads(profile_path.read_text(encoding="utf-8"))
