#!/usr/bin/env python3
"""Convert CrossTask annotation CSV files to standard GT JSON."""

from __future__ import annotations

import argparse
import csv
import json
import shutil
import subprocess
import zipfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_RELEASE_URL = "https://www.di.ens.fr/~dzhukov/crosstask/crosstask_release.zip"
DEFAULT_OUT_DIR = REPO_ROOT / "data" / "crosstask"


def download_release(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    curl = shutil.which("curl")
    if not curl:
        raise RuntimeError("curl is required to download CrossTask release")
    subprocess.run([curl, "-fsSL", "-o", str(dest), url], check=True)


def load_task_catalog(task_primary_path: Path) -> dict[int, dict[int, str]]:
    """Return task_id -> {step_id: label}."""
    catalog: dict[int, dict[int, str]] = {}
    blocks = task_primary_path.read_text(encoding="utf-8").strip().split("\n\n")

    for block in blocks:
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if len(lines) < 5:
            continue
        task_id = int(lines[0])
        step_names = [name.strip() for name in lines[4].split(",") if name.strip()]
        catalog[task_id] = {
            step_id: label for step_id, label in enumerate(step_names, start=1)
        }

    return catalog


def convert_csv(csv_path: Path, step_labels: dict[int, str]) -> list[dict]:
    ground_truth: list[dict] = []
    with csv_path.open(encoding="utf-8") as handle:
        reader = csv.reader(handle)
        for row in reader:
            if len(row) < 3:
                continue
            step_id = int(row[0])
            ground_truth.append(
                {
                    "start": float(row[1]),
                    "end": float(row[2]),
                    "label": step_labels.get(step_id, f"step_{step_id}"),
                    "step_id": step_id,
                }
            )
    return ground_truth


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=DEFAULT_RELEASE_URL)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--skip-download", action="store_true")
    args = parser.parse_args()

    out_dir = args.out_dir
    zip_path = out_dir / "crosstask_release.zip"
    extract_dir = out_dir / "release"
    release_root = extract_dir / "crosstask_release"

    if not args.skip_download:
        print(f"Downloading {args.url}")
        download_release(args.url, zip_path)
        extract_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as archive:
            archive.extractall(extract_dir)

    if release_root.is_dir():
        root = release_root
    else:
        root = extract_dir

    annotations_dir = root / "annotations"
    task_primary = root / "tasks_primary.txt"
    if not annotations_dir.is_dir():
        raise FileNotFoundError(f"Missing annotations directory: {annotations_dir}")

    step_labels = load_task_catalog(task_primary)
    gt_dir = out_dir / "gt"
    gt_dir.mkdir(parents=True, exist_ok=True)

    count = 0
    for csv_path in sorted(annotations_dir.glob("*.csv")):
        task_id_str, _video_id = csv_path.stem.split("_", 1)
        task_id = int(task_id_str)
        gt = convert_csv(csv_path, step_labels.get(task_id, {}))
        (gt_dir / f"{csv_path.stem}.json").write_text(
            json.dumps(gt, indent=2),
            encoding="utf-8",
        )
        count += 1

    videos = sorted(path.stem for path in gt_dir.glob("*.json"))
    splits = out_dir / "splits"
    splits.mkdir(parents=True, exist_ok=True)
    (splits / "all_annotated.txt").write_text("\n".join(videos) + "\n", encoding="utf-8")
    (splits / "r50_subset.txt").write_text(
        "\n".join(
            [
                "# Fill with the 50-video CrossTask subset once confirmed with your prof.",
                *videos[:50],
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    print(f"Converted {count} CrossTask annotation files -> {gt_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
