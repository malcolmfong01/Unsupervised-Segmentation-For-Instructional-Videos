"""Write HTM-Align evaluation outputs."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from typing import Any

from .io import load_segmentation_profile
from .metrics import aggregate_results


def format_metric_row(row: dict[str, Any]) -> str:
    return (
        f"{row['video_id']:<18} "
        f"{row.get('num_ground_truth', 0):>4} "
        f"{row.get('num_predicted', 0):>5} "
        f"{row.get('r1', 0.0):>6.3f} "
        f"{row.get('mean_iou', 0.0):>6.3f} "
        f"{row.get('iou_at_0.1', 0.0):>7.3f} "
        f"{row.get('iou_at_0.3', 0.0):>7.3f} "
        f"{row.get('iou_at_0.5', 0.0):>7.3f}"
    )


def format_metrics_report(
    rows: list[dict[str, Any]],
    summary: dict[str, Any],
) -> str:
    lines = ["# HTM-Align evaluation", ""]
    if summary.get("sample_size"):
        lines.extend(
            [
                f"- Sample: {summary['sample_size']} videos (seed={summary.get('seed', 'n/a')})",
                "",
            ]
        )
    else:
        lines.append(f"- Videos: {summary.get('video_count', len(rows))}")
        lines.append("")

    header = (
        f"{'Video':<18} {'GT':>4} {'Pred':>5} {'R@1':>6} "
        f"{'mIoU':>6} {'IoU@0.1':>7} {'IoU@0.3':>7} {'IoU@0.5':>7}"
    )
    divider = "-" * len(header)
    lines.extend([header, divider])
    lines.extend(format_metric_row(row) for row in rows)
    lines.append(divider)
    lines.append(
        f"{'MEAN':<18} {'':>4} {'':>5} "
        f"{summary.get('avg_r1', 0.0):>6.3f} "
        f"{summary.get('avg_mean_iou', 0.0):>6.3f} "
        f"{summary.get('avg_iou_at_0.1', 0.0):>7.3f} "
        f"{summary.get('avg_iou_at_0.3', 0.0):>7.3f} "
        f"{summary.get('avg_iou_at_0.5', 0.0):>7.3f}"
    )
    return "\n".join(lines)


def write_outputs(
    output_dir: Path,
    rows: list[dict[str, Any]],
    *,
    sample_meta: dict[str, Any] | None = None,
    predictions_dir: Path | None = None,
) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)

    fieldnames = [
        "video_id",
        "num_ground_truth",
        "num_predicted",
        "r1",
        "mean_iou",
        "iou_at_0.1",
        "iou_at_0.3",
        "iou_at_0.5",
    ]
    metrics_path = output_dir / "metrics.csv"
    with metrics_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)

    summary = aggregate_results(rows, sample_meta=sample_meta)
    profile = load_segmentation_profile(predictions_dir)
    if profile:
        summary["segmentation_profile"] = profile.get("profile")

    summary_path = output_dir / "summary.json"
    summary_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    report_path = output_dir / "report.md"
    report_text = format_metrics_report(rows, summary)
    report_path.write_text(report_text, encoding="utf-8")

    print(f"Wrote {metrics_path}")
    print(f"Wrote {summary_path}")
    print(f"Wrote {report_path}")
    print()
    print(report_text)


def format_row_log(row: dict[str, Any]) -> str:
    return (
        f"{row['video_id']}: "
        f"r1={row.get('r1', 0.0):.3f} "
        f"miou={row.get('mean_iou', 0.0):.3f} "
        f"iou@0.5={row.get('iou_at_0.5', 0.0):.3f}"
    )
