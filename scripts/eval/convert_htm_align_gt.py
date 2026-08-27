#!/usr/bin/env python3
"""Download HTM-Align annotations and convert alignable sentences to GT JSON."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_JSON_URL = "http://www.robots.ox.ac.uk/~htd/tan/htm_align.json"
DEFAULT_OUT_DIR = REPO_ROOT / "data" / "htm_align"


def download_json(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        with urllib.request.urlopen(url, timeout=120) as response:
            dest.write_bytes(response.read())
    except Exception:
        curl = shutil.which("curl")
        if not curl:
            raise
        subprocess.run([curl, "-fsSL", "-o", str(dest), url], check=True)


def convert_entry(sentences: list) -> list[dict]:
    ground_truth: list[dict] = []
    for item in sentences:
        if not isinstance(item, list) or len(item) < 4:
            continue
        alignable, start, end, text = item[0], item[1], item[2], item[3]
        if int(alignable) != 1:
            continue
        ground_truth.append(
            {
                "start": float(start),
                "end": float(end),
                "label": str(text),
            }
        )
    return ground_truth


def write_splits(video_ids: list[str], out_dir: Path) -> None:
    splits = out_dir / "splits"
    splits.mkdir(parents=True, exist_ok=True)

    full_path = splits / "full_80.txt"
    full_path.write_text("\n".join(video_ids) + "\n", encoding="utf-8")

    subset_path = splits / "subset_30.txt"
    if not subset_path.exists():
        subset_path.write_text(
            "\n".join(
                [
                    "# Fill this list after confirming the 30-video HTM-Align subset with your prof.",
                    "# Example (first 30 IDs from full_80):",
                    *video_ids[:30],
                ]
            )
            + "\n",
            encoding="utf-8",
        )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=DEFAULT_JSON_URL)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument(
        "--skip-download",
        action="store_true",
        help="Use existing htm_align.json in --out-dir",
    )
    args = parser.parse_args()

    out_dir = args.out_dir
    raw_path = out_dir / "htm_align.json"
    gt_dir = out_dir / "gt"

    if not args.skip_download:
        print(f"Downloading {args.url}")
        download_json(args.url, raw_path)
    elif not raw_path.exists():
        parser.error(f"{raw_path} not found; remove --skip-download")

    data = json.loads(raw_path.read_text(encoding="utf-8"))
    gt_dir.mkdir(parents=True, exist_ok=True)

    video_ids = sorted(data.keys())
    for video_id in video_ids:
        gt = convert_entry(data[video_id])
        (gt_dir / f"{video_id}.json").write_text(
            json.dumps(gt, indent=2),
            encoding="utf-8",
        )

    write_splits(video_ids, out_dir)
    print(f"Converted {len(video_ids)} videos -> {gt_dir}")
    print(f"Wrote splits in {out_dir / 'splits'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
