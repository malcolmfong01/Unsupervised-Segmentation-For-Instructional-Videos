#!/usr/bin/env python3
"""Count timestamp edits between two saved segment directories and write a clamp.

No model call. An endpoint that moves by more than --threshold seconds is
put back to the before time. A batch tail is an index whose remainder on
division by --batch-size is batch-size - 1.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def to_seconds(part: str) -> int:
    pieces = [int(piece) for piece in part.split(":")]
    if len(pieces) == 2:
        return pieces[0] * 60 + pieces[1]
    if len(pieces) == 3:
        return pieces[0] * 3600 + pieces[1] * 60 + pieces[2]
    raise ValueError(part)


def parse_range(text: str) -> tuple[int, int]:
    start_text, end_text = text.split("-", 1)
    return to_seconds(start_text), to_seconds(end_text)


def format_clock(seconds: int) -> str:
    if seconds >= 3600:
        hours, remainder = divmod(seconds, 3600)
        minutes, secs = divmod(remainder, 60)
        return f"{hours}:{minutes:02d}:{secs:02d}"
    minutes, secs = divmod(seconds, 60)
    return f"{minutes}:{secs:02d}"


def load_segments(path: Path) -> list[dict]:
    data = json.loads(path.read_text())
    if not isinstance(data, list):
        raise SystemExit(f"{path} is not a segment list")
    return data


def audit(before_dir: Path, after_dir: Path, clamped_dir: Path, threshold: float, batch_size: int) -> None:
    before_files = sorted(before_dir.glob("*_segments.json"))
    if not before_files:
        raise SystemExit(f"no segment files in {before_dir}")
    clamped_dir.mkdir(parents=True, exist_ok=True)

    intervals = 0
    string_changes = 0
    same_endpoint_changes = 0
    title_changes = 0
    description_changes = 0
    transcription_cleared = 0
    wide_intervals = 0
    endpoint_restores = 0
    tails: list[tuple[str, int, str, str]] = []

    for before_path in before_files:
        after_path = after_dir / before_path.name
        if not after_path.is_file():
            raise SystemExit(f"missing after file {after_path}")
        before = load_segments(before_path)
        after = load_segments(after_path)
        if len(before) != len(after):
            raise SystemExit(f"count mismatch in {before_path.name}")
        video_id = before_path.name[: -len("_segments.json")]
        clamped: list[dict] = []
        for index, (old, new) in enumerate(zip(before, after)):
            intervals += 1
            if old.get("Title") != new.get("Title"):
                title_changes += 1
            if old.get("Description") != new.get("Description"):
                description_changes += 1
            if "Transcription" in old and "Transcription" not in new:
                transcription_cleared += 1
            old_text = str(old["Timestamps"])
            new_text = str(new["Timestamps"])
            old_start, old_end = parse_range(old_text)
            new_start, new_end = parse_range(new_text)
            if old_text != new_text:
                string_changes += 1
                if (old_start, old_end) == (new_start, new_end):
                    same_endpoint_changes += 1
            start_delta = new_start - old_start
            end_delta = new_end - old_end
            wide = abs(start_delta) > threshold or abs(end_delta) > threshold
            if wide:
                wide_intervals += 1
                if index % batch_size == batch_size - 1:
                    tails.append((video_id, index, old_text, new_text))
            kept_start = old_start if abs(start_delta) > threshold else new_start
            kept_end = old_end if abs(end_delta) > threshold else new_end
            if kept_start != new_start:
                endpoint_restores += 1
            if kept_end != new_end:
                endpoint_restores += 1
            if kept_end < kept_start:
                raise SystemExit(f"inverted interval {video_id} index {index}")
            row = dict(new)
            row["Timestamps"] = f"{format_clock(kept_start)}-{format_clock(kept_end)}"
            clamped.append(row)
        (clamped_dir / before_path.name).write_text(json.dumps(clamped, indent=2) + "\n")

    print(f"intervals {intervals}")
    print(f"timestamp_string_changes {string_changes}")
    print(f"same_endpoint_string_changes {same_endpoint_changes}")
    print(f"title_changes {title_changes}")
    print(f"description_changes {description_changes}")
    print(f"transcription_cleared {transcription_cleared}")
    print(f"shifts_past_{threshold:g}s {wide_intervals}")
    print(f"endpoint_restores {endpoint_restores}")
    print(f"batch_tail_shifts {len(tails)}")
    for video_id, index, old_text, new_text in tails:
        print(f"batch_tail {video_id} index {index} {old_text} -> {new_text}")
    print(f"wrote {clamped_dir}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--before", type=Path, required=True)
    parser.add_argument("--after", type=Path, required=True)
    parser.add_argument("--clamped", type=Path, required=True)
    parser.add_argument("--threshold", type=float, default=3.0)
    parser.add_argument("--batch-size", type=int, default=30)
    args = parser.parse_args()
    audit(args.before, args.after, args.clamped, args.threshold, args.batch_size)


if __name__ == "__main__":
    main()
