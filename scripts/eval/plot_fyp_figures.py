"""Figures for the FYP report. Numbers come only from committed result files."""

from __future__ import annotations

import csv
import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "results" / "htm_align" / "figures"
N40 = ROOT / "results" / "htm_align" / "eval_e_n40" / "metrics.csv"
ABLATION = ROOT / "results" / "htm_align" / "ablation_e0c56a3"
GT_DIR = ROOT / "data" / "htm_align" / "gt"
PRED_DIR = ROOT / "results" / "htm_align" / "predictions_refined"

# Okabe–Ito
BLUE = "#0072B2"
ORANGE = "#E69F00"
GREEN = "#009E73"
VERMILION = "#D55E00"
SKY = "#56B4E9"
BLACK = "#222222"

TIMELINE_IDS = [
    ("-0XlcSx1lNs", "5-3-timeline-paniaram.png", "Paniaram"),
    ("--3t0-oT8Y0", "5-4-timeline-count-ok.png", "Count close, location wrong"),
    ("--8UXbprtJo", "5-5-timeline-flooded.png", "Many predicted rows"),
]


def read_metrics(path: Path) -> list[dict[str, str]]:
    with path.open(newline="") as handle:
        return list(csv.DictReader(handle))


def pred_gt(rows: list[dict[str, str]]) -> float:
    ratios = [
        int(row["num_predicted"]) / int(row["num_ground_truth"]) for row in rows
    ]
    return float(np.mean(ratios))


def bootstrap(values: np.ndarray, draws: int = 10_000, seed: int = 0) -> dict[str, float]:
    rng = np.random.default_rng(seed)
    picks = rng.integers(0, len(values), size=(draws, len(values)))
    means = values[picks].mean(axis=1)
    low, high = np.quantile(means, [0.025, 0.975])
    return {
        "n_videos": int(len(values)),
        "draws": draws,
        "seed": seed,
        "point": float(values.mean()),
        "ci95_low": float(low),
        "ci95_high": float(high),
    }


def parse_range(text: str) -> tuple[float, float]:
    start_text, end_text = text.split("-", 1)

    def to_seconds(part: str) -> float:
        pieces = [float(piece) for piece in part.split(":")]
        if len(pieces) == 2:
            return pieces[0] * 60 + pieces[1]
        if len(pieces) == 3:
            return pieces[0] * 3600 + pieces[1] * 60 + pieces[2]
        raise ValueError(part)

    return to_seconds(start_text), to_seconds(end_text)


def style() -> None:
    plt.rcParams.update(
        {
            "font.size": 10,
            "axes.labelsize": 11,
            "axes.edgecolor": BLACK,
            "axes.labelcolor": BLACK,
            "xtick.color": BLACK,
            "ytick.color": BLACK,
            "text.color": BLACK,
            "figure.facecolor": "white",
            "axes.facecolor": "white",
            "savefig.facecolor": "white",
            "pdf.fonttype": 42,
            "ps.fonttype": 42,
        }
    )


def plot_pipeline() -> None:
    steps = [
        "Video",
        "Whisper\nword clocks",
        "Phrase\npacking",
        "Gemini groups\nand titles",
        "Boundary edit\nasks for at most 3 s\nReturned times\nare kept",
        "JSON\nTitles ignored\nby the scorer",
    ]
    fig, ax = plt.subplots(figsize=(11.2, 2.6))
    ax.set_xlim(0, len(steps))
    ax.set_ylim(0, 1)
    ax.axis("off")
    for index, label in enumerate(steps):
        patch = FancyBboxPatch(
            (index + 0.06, 0.18),
            0.88,
            0.64,
            boxstyle="round,pad=0.02,rounding_size=0.08",
            linewidth=1,
            edgecolor=BLUE,
            facecolor="#E8F1F8",
        )
        ax.add_patch(patch)
        ax.text(index + 0.5, 0.5, label, ha="center", va="center", fontsize=8.5)
        if index < len(steps) - 1:
            ax.annotate(
                "",
                xy=(index + 1.06, 0.5),
                xytext=(index + 0.94, 0.5),
                arrowprops={"arrowstyle": "-|>", "color": BLACK, "lw": 1},
            )
    fig.tight_layout()
    fig.savefig(OUT / "3-1-pipeline.png", dpi=200)
    plt.close(fig)


def plot_ablation() -> dict[str, dict[str, float]]:
    modes = [
        ("vision_only", "Video only"),
        ("vision_text", "Video plus words"),
        ("heuristic", "Speech rules"),
        ("gemini_grouped", "Gemini grouping"),
    ]
    summary: dict[str, dict[str, float]] = {}
    labels = []
    r1, iou, density = [], [], []
    for folder, label in modes:
        rows = read_metrics(ABLATION / f"eval_{folder}" / "metrics.csv")
        profile = json.loads(
            (ABLATION / f"predictions_{folder}" / "segmentation_profile.json").read_text()
        )
        if profile.get("profile") != "htm-align":
            raise SystemExit(f"{folder} profile is {profile}")
        if len(rows) != 10:
            raise SystemExit(f"{folder} has {len(rows)} rows")
        record = {
            "n": len(rows),
            "r1": float(np.mean([float(row["r1"]) for row in rows])),
            "iou_at_0.5": float(np.mean([float(row["iou_at_0.5"]) for row in rows])),
            "pred_gt": pred_gt(rows),
        }
        summary[folder] = record
        labels.append(label)
        r1.append(record["r1"])
        iou.append(record["iou_at_0.5"])
        density.append(record["pred_gt"])

    x = np.arange(len(labels))
    width = 0.36
    fig, axes = plt.subplots(1, 2, figsize=(10.6, 4.2))
    axes[0].bar(x - width / 2, r1, width, label="Start-in-interval", color=BLUE)
    axes[0].bar(x + width / 2, iou, width, label="IoU@0.5", color=ORANGE)
    axes[0].set_ylim(0, 1)
    axes[0].set_ylabel("Unweighted mean of per-video rates")
    for axis in axes:
        axis.set_xticks(x, labels, rotation=15, ha="right")
    axes[0].legend(frameon=False)
    axes[0].set_title("Localisation")
    axes[1].bar(x, density, color=GREEN)
    axes[1].set_ylabel("Unweighted mean of pred/GT")
    axes[1].set_title("Density")
    axes[0].set_xlabel("Each setup, 10 videos")
    axes[1].set_xlabel("Each setup, 10 videos")
    fig.tight_layout()
    fig.savefig(OUT / "5-1-ablation-bars.png", dpi=200)
    plt.close(fig)
    return summary


def plot_scatter(rows: list[dict[str, str]]) -> None:
    density = np.array(
        [int(row["num_predicted"]) / int(row["num_ground_truth"]) for row in rows]
    )
    r1 = np.array([float(row["r1"]) for row in rows])
    iou = np.array([float(row["iou_at_0.5"]) for row in rows])
    ids = [row["video_id"] for row in rows]
    marked = {"-0XlcSx1lNs", "--3t0-oT8Y0", "--8UXbprtJo"}

    fig, ax = plt.subplots(figsize=(6.4, 4.4))
    ordinary = [index for index, video_id in enumerate(ids) if video_id not in marked]
    scatter = ax.scatter(
        density[ordinary],
        r1[ordinary],
        c=iou[ordinary],
        cmap="viridis",
        vmin=0,
        vmax=1,
        s=42,
        edgecolors="white",
        linewidths=0.4,
        zorder=2,
    )
    for video_id, marker in (
        ("-0XlcSx1lNs", "D"),
        ("--3t0-oT8Y0", "s"),
        ("--8UXbprtJo", "^"),
    ):
        index = ids.index(video_id)
        ax.scatter(
            density[index],
            r1[index],
            c=[iou[index]],
            cmap="viridis",
            vmin=0,
            vmax=1,
            s=90,
            marker=marker,
            edgecolors=BLACK,
            linewidths=0.8,
            zorder=3,
            label={"-0XlcSx1lNs": "Video 8", "--3t0-oT8Y0": "Video 3", "--8UXbprtJo": "Video 4"}[video_id],
        )
    colourbar = fig.colorbar(scatter, ax=ax)
    colourbar.set_label("IoU@0.5")
    ax.set_xlabel("pred/GT for that video")
    ax.set_ylabel("Start-in-interval for that video")
    ax.set_ylim(-0.05, 1.05)
    ax.legend(frameon=False, fontsize=8, loc="lower right")
    fig.tight_layout()
    fig.savefig(OUT / "5-2-scatter.png", dpi=200)
    plt.close(fig)


def plot_timeline(video_id: str, filename: str, title: str) -> None:
    ground_truth = json.loads((GT_DIR / f"{video_id}.json").read_text())
    predictions = json.loads((PRED_DIR / f"{video_id}_segments.json").read_text())
    pred_spans = [parse_range(item["Timestamps"]) for item in predictions]
    gt_spans = [(item["start"], item["end"]) for item in ground_truth]
    end = max(
        max(span[1] for span in gt_spans),
        max(span[1] for span in pred_spans),
    )

    fig, ax = plt.subplots(figsize=(9.2, 2.4))
    for start, stop in gt_spans:
        ax.barh(1, stop - start, left=start, height=0.45, color=BLUE, linewidth=0)
    for start, stop in pred_spans:
        ax.barh(0, stop - start, left=start, height=0.45, color=ORANGE, linewidth=0)
    ax.set_yticks([0, 1], ["Predicted", "Ground truth"])
    ax.set_xlabel("Time (seconds)")
    ax.set_xlim(0, end * 1.01)
    ax.set_title(title, loc="left", fontsize=10)
    fig.tight_layout()
    fig.savefig(OUT / filename, dpi=200)
    plt.close(fig)


def paired_difference(before_rows: list[dict[str, str]], after_rows: list[dict[str, str]], key: str) -> dict[str, float]:
    before = {row["video_id"]: float(row[key]) for row in before_rows}
    after = {row["video_id"]: float(row[key]) for row in after_rows}
    ids = sorted(before)
    delta = np.array([after[video_id] - before[video_id] for video_id in ids])
    return bootstrap(delta)


def split_payload(rows: list[dict[str, str]]) -> dict[str, object]:
    ratios = np.array(
        [
            int(row["num_predicted"]) / int(row["num_ground_truth"])
            for row in rows
        ]
    )
    return {
        "pred_gt_unweighted": pred_gt(rows),
        "r1": bootstrap(np.array([float(row["r1"]) for row in rows])),
        "iou_at_0.5": bootstrap(np.array([float(row["iou_at_0.5"]) for row in rows])),
        "pred_gt": bootstrap(ratios),
    }


def main() -> None:
    style()
    OUT.mkdir(parents=True, exist_ok=True)
    rows40 = read_metrics(N40)
    if len(rows40) != 40:
        raise SystemExit("unexpected row counts")

    plot_pipeline()
    ablation = plot_ablation()
    plot_scatter(rows40)
    for video_id, filename, title in TIMELINE_IDS:
        plot_timeline(video_id, filename, title)

    before_rows = read_metrics(ABLATION / "eval_gemini_grouped" / "metrics.csv")
    after_rows = read_metrics(ABLATION / "eval_boundary_edit" / "metrics.csv")
    clamped_rows = read_metrics(ABLATION / "eval_boundary_clamped" / "metrics.csv")
    payload = {
        "n40": split_payload(rows40),
        "ablation_e0c56a3": ablation,
        "boundary_edit_pair": {
            "n_videos": 10,
            "r1_difference": paired_difference(before_rows, after_rows, "r1"),
            "iou_at_0.5_difference": paired_difference(before_rows, after_rows, "iou_at_0.5"),
            "mean_iou_difference": paired_difference(before_rows, after_rows, "mean_iou"),
        },
        "boundary_clamp_pair": {
            "n_videos": 10,
            "clamped_minus_before": {
                "r1_difference": paired_difference(before_rows, clamped_rows, "r1"),
                "iou_at_0.5_difference": paired_difference(before_rows, clamped_rows, "iou_at_0.5"),
            },
            "unclamped_minus_clamped": {
                "r1_difference": paired_difference(clamped_rows, after_rows, "r1"),
                "iou_at_0.5_difference": paired_difference(clamped_rows, after_rows, "iou_at_0.5"),
            },
        },
        "note": (
            "Bootstrap resamples video-level scores with replacement from a "
            "generator seeded at 0. For the 40, it is the spread of that fixed "
            "list, not a draw from all 80. For the ten-video pairs, each "
            "difference resamples the per-video later-minus-earlier values. "
            "boundary_clamp_pair compares the saved edit with a file that puts "
            "endpoints moved by more than 3 seconds back to the grouping time."
        ),
    }
    (OUT / "bootstrap.json").write_text(json.dumps(payload, indent=2) + "\n")
    print(json.dumps(payload, indent=2))


if __name__ == "__main__":
    main()
