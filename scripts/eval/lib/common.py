"""Shared helpers for HTM-Align evaluation scripts."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_UPLOAD_DIR = REPO_ROOT / "storage" / "uploads"
DEFAULT_HTM_VIDEO_DIR = REPO_ROOT / "data" / "htm_align" / "videos"
DEFAULT_HTM_GT_DIR = REPO_ROOT / "data" / "htm_align" / "gt"
DEFAULT_HTM_PREDICTIONS_DIR = REPO_ROOT / "results" / "htm_align" / "predictions_refined"
DEFAULT_HTM_EVAL_DIR = REPO_ROOT / "results" / "htm_align" / "eval_e_n30"
DEFAULT_HTM_SAMPLE_SPLIT = REPO_ROOT / "data" / "htm_align" / "splits" / "n30.txt"


def load_video_list(path: Path) -> list[str]:
    return [
        line.strip()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]


def http_json(
    method: str,
    url: str,
    payload: dict | None = None,
    timeout: float = 600.0,
) -> dict:
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"

    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {url} failed ({exc.code}): {detail}") from exc


def wait_for_services(base_url: str, timeout_sec: float = 120.0) -> None:
    deadline = time.time() + timeout_sec
    status_url = f"{base_url.rstrip('/')}/api/status"
    while time.time() < deadline:
        try:
            payload = http_json("GET", status_url, timeout=10.0)
            if payload.get("success") and payload.get("data", {}).get("ready"):
                return
        except Exception:
            pass
        time.sleep(2.0)
    raise TimeoutError(f"Services not ready at {status_url}")
