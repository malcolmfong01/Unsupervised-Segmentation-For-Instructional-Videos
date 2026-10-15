#!/usr/bin/env python3
"""Qualitative timeline for Video 8 (Paniaram).

The frame strip uses the same time axis as the bars, and both stop at one
third of the video so the steps are large enough to read. No model call.
"""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
VIDEO_ID = "-0XlcSx1lNs"
OUT = ROOT / "results" / "htm_align" / "figures" / "video-8-steps.png"
FRAME_DIR = Path("/tmp/fyp_review/video8-frames")
FRAME_COUNT = 8
SHOWN_FRACTION = 1 / 3
UNMATCHED_SHADES = ["#D0D0D0", "#A6A6A6", "#7A7A7A", "#555555"]

# The dataset stores the spoken sentence. These are the same sentences, cut
# down so the legend fits.
GROUND_TRUTH_LEGEND = [
    "Add oil to the pan",
    "Add onions",
    "Stir fry",
    "Add turmeric powder",
    "Pepper powder and chili powder",
    "Mix well and cook it",
    "Break about 4 eggs",
    "Beat well",
    "Add pepper powder and mix",
    "Add the dosa batter",
    "Mix everything well",
    "Add the masala mixture",
    "Add coriander and curry leaves",
    "Add oil",
    "Add the batter",
    "Close and cook",
    "Turn each paniyaram and cook",
]

GROUND_TRUTH_COLOURS = [
    "#0072B2", "#E69F00", "#009E73", "#CC79A7", "#56B4E9",
    "#D55E00", "#F0E442", "#332288", "#882255", "#44AA99",
    "#117733", "#DDCC77", "#88CCEE", "#AA4499", "#999933",
    "#661100", "#6699CC",
]


def parse_range(value: str) -> tuple[float, float]:
    start, end = value.split("-")

    def seconds(part: str) -> float:
        minutes, secs = part.split(":")
        return int(minutes) * 60 + float(secs)

    return seconds(start), seconds(end)


def video_duration(video: Path) -> float:
    output = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "csv=p=0", str(video),
        ],
        text=True,
    )
    return float(output.strip())


def extract_frames(video: Path, duration: float) -> list[Image.Image]:
    FRAME_DIR.mkdir(parents=True, exist_ok=True)
    slot = duration / FRAME_COUNT
    frames = []
    for index in range(FRAME_COUNT):
        midpoint = (index + 0.5) * slot
        destination = FRAME_DIR / f"frame-{index}.jpg"
        subprocess.check_call(
            [
                "ffmpeg", "-y", "-ss", f"{midpoint:.2f}", "-i", str(video),
                "-frames:v", "1", "-vf", "scale=240:-1", str(destination),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        frames.append(Image.open(destination).convert("RGB"))
    return frames


def matched_ground_truth(span: tuple[float, float], ground_truth: list[tuple[float, float]]) -> int | None:
    """Index of the ground-truth step this prediction mostly covers."""
    start, end = span
    length = end - start
    if length <= 0:
        return None
    best_overlap = 0.0
    best_index = None
    for index, (ground_start, ground_end) in enumerate(ground_truth):
        overlap = min(end, ground_end) - max(start, ground_start)
        if overlap > best_overlap:
            best_overlap = overlap
            best_index = index
    if best_index is None or best_overlap / length < 0.5:
        return None
    return best_index


def prediction_colours(spans: list[tuple[float, float]], ground_truth: list[tuple[float, float]]) -> list[str]:
    """Matched steps reuse the ground-truth colour. The others get distinct greys."""
    colours = []
    unmatched = 0
    for span in spans:
        matched = matched_ground_truth(span, ground_truth)
        if matched is None:
            colours.append(UNMATCHED_SHADES[unmatched % len(UNMATCHED_SHADES)])
            unmatched += 1
        else:
            colours.append(GROUND_TRUTH_COLOURS[matched])
    return colours


def clip_span(span: tuple[float, float], window: float) -> tuple[float, float] | None:
    start, end = span
    if end <= 0 or start >= window:
        return None
    return max(start, 0.0), min(end, window)


def draw_row(ax, spans: list[tuple[float, float]], colours: list[str], y: float, window: float) -> None:
    for span, colour in zip(spans, colours, strict=True):
        clipped = clip_span(span, window)
        if clipped is None:
            continue
        start, end = clipped
        ax.barh(
            y, end - start, left=start, height=0.62,
            color=colour, edgecolor="white", linewidth=0.4,
        )


def main() -> None:
    ground_truth = json.loads((ROOT / "data" / "htm_align" / "gt" / f"{VIDEO_ID}.json").read_text())
    predicted = json.loads(
        (ROOT / "results" / "htm_align" / "predictions_refined" / f"{VIDEO_ID}_segments.json").read_text()
    )
    if len(ground_truth) != len(GROUND_TRUTH_LEGEND):
        raise SystemExit("legend length does not match the ground truth")

    video = ROOT / "data" / "htm_align" / "videos" / f"{VIDEO_ID}.mp4"
    shown = video_duration(video) * SHOWN_FRACTION
    frames = extract_frames(video, shown)
    ground_spans = [(step["start"], step["end"]) for step in ground_truth]
    predicted_spans = [parse_range(step["Timestamps"]) for step in predicted]
    predicted_colours = prediction_colours(predicted_spans, ground_spans)
    slot = shown / FRAME_COUNT
    visible_ground_truth = [
        (label, colour)
        for label, colour, span in zip(GROUND_TRUTH_LEGEND, GROUND_TRUTH_COLOURS, ground_spans, strict=True)
        if clip_span(span, shown) is not None
    ]
    visible_predicted = [
        (step["Title"], colour)
        for step, colour, span in zip(predicted, predicted_colours, predicted_spans, strict=True)
        if clip_span(span, shown) is not None
    ]

    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#222222",
        "axes.labelcolor": "#222222",
        "xtick.color": "#222222",
    })
    fig, (frame_axis, bar_axis) = plt.subplots(
        2, 1, figsize=(11.6, 6.4), sharex=True,
        gridspec_kw={"height_ratios": [1.15, 2.1], "hspace": 0.08},
    )

    for index, frame in enumerate(frames):
        frame_axis.imshow(
            np.asarray(frame),
            extent=(index * slot, (index + 1) * slot, 0, 1),
            aspect="auto",
            interpolation="bilinear",
        )
    frame_axis.set_xlim(0, shown)
    frame_axis.set_ylim(0, 1)
    frame_axis.set_yticks([])
    frame_axis.tick_params(axis="x", labelbottom=False, length=0)
    for spine in frame_axis.spines.values():
        spine.set_visible(False)
    frame_axis.set_ylabel("Video", rotation=0, ha="right", va="center", labelpad=28)

    draw_row(bar_axis, ground_spans, GROUND_TRUTH_COLOURS, 1, shown)
    draw_row(bar_axis, predicted_spans, predicted_colours, 0, shown)
    bar_axis.set_yticks([0, 1], ["Predicted steps", "Ground truth"])
    bar_axis.set_ylim(-0.55, 1.55)
    bar_axis.set_xlim(0, shown)
    bar_axis.set_xlabel("Time (seconds)")
    bar_axis.set_xticks(range(0, int(shown) + 1, 10))
    bar_axis.tick_params(axis="y", length=0)
    for spine in ("top", "right"):
        bar_axis.spines[spine].set_visible(False)

    ground_truth_legend = bar_axis.legend(
        [plt.Rectangle((0, 0), 1, 1, color=colour) for _, colour in visible_ground_truth],
        [label for label, _ in visible_ground_truth],
        title="Ground truth (HTM-Align)",
        loc="upper left",
        bbox_to_anchor=(1.01, 1.55),
        frameon=False,
        fontsize=7.5,
        title_fontsize=9,
    )
    bar_axis.add_artist(ground_truth_legend)
    bar_axis.legend(
        [plt.Rectangle((0, 0), 1, 1, color=colour) for _, colour in visible_predicted],
        [label for label, _ in visible_predicted],
        title="Predicted steps",
        loc="lower left",
        bbox_to_anchor=(1.01, -0.08),
        frameon=False,
        fontsize=7.5,
        title_fontsize=9,
    )
    fig.savefig(OUT, dpi=200, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print(OUT)


if __name__ == "__main__":
    main()
