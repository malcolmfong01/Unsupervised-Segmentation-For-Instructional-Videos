# Shared helpers for services/transcription/.venv
# Source from repo scripts (bash). Caller should set ROOT before sourcing.

if [[ -z "${ROOT:-}" ]]; then
  if [[ -z "${BASH_VERSION:-}" ]] || [[ -z "${BASH_SOURCE[0]:-}" ]]; then
    echo "transcription-venv.sh: set ROOT or source from bash (e.g. ./scripts/setup.sh)" >&2
    return 1 2>/dev/null || exit 1
  fi
  _LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  _SCRIPTS_DIR="$(cd "$_LIB_DIR/.." && pwd)"
  ROOT="$(cd "$_SCRIPTS_DIR/.." && pwd)"
fi

TRANSCRIPTION_DIR="$ROOT/services/transcription"

transcription_venv_dir() {
  echo "$TRANSCRIPTION_DIR/.venv"
}

transcription_python() {
  echo "$(transcription_venv_dir)/bin/python"
}

transcription_venv_broken() {
  local py venv_dir
  py="$(transcription_python)"
  venv_dir="$(transcription_venv_dir)"

  [[ ! -x "$py" ]] && return 0
  if ! "$py" -c "import uvicorn" 2>/dev/null; then
    return 0
  fi
  if [[ -f "$venv_dir/bin/uvicorn" ]] && grep -q "reimplementation of alans work" "$venv_dir/bin/uvicorn" 2>/dev/null; then
    return 0
  fi
  return 1
}

ensure_transcription_venv() {
  local py venv_dir
  venv_dir="$(transcription_venv_dir)"
  py="$(transcription_python)"

  if [[ -d "$venv_dir" ]] && transcription_venv_broken; then
    echo "==> Recreating broken transcription venv at $venv_dir"
    rm -rf "$venv_dir"
  fi

  if [[ ! -d "$venv_dir" ]]; then
    echo "==> Creating transcription venv..."
    python3 -m venv "$venv_dir"
    py="$(transcription_python)"
  fi

  echo "==> Installing transcription dependencies..."
  "$py" -m pip install -q -U pip
  "$py" -m pip install -q -r "$TRANSCRIPTION_DIR/requirements.txt"
}
