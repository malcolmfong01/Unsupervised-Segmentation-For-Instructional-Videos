#!/usr/bin/env bash
# Cloud Agent install step.
#
# Ensures the one base-image system dependency that the repo scripts assume
# (python3-venv / ensurepip) is present, then delegates to the repository's
# canonical setup script (scripts/setup.sh) which creates the transcription
# virtualenv, installs Python + npm dependencies, and seeds apps/web/.env.local.
#
# Idempotent: safe to run on a fresh default image or on a snapshot that
# already has the venv package and dependencies installed.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# faster-whisper + FastAPI live in a Python venv. Some base images ship Python
# without the `ensurepip` module, which makes `python3 -m venv` fail. Install
# the matching python3-venv package only when it is actually missing.
if ! python3 -c "import ensurepip" >/dev/null 2>&1; then
  echo "==> ensurepip missing; installing python3-venv"
  PY_MINOR="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
  sudo apt-get update -qq
  sudo apt-get install -y -qq "python${PY_MINOR}-venv" || sudo apt-get install -y -qq python3-venv
fi

bash scripts/setup.sh
