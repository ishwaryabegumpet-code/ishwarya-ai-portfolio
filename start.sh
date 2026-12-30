#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VENV_PY="${ROOT}/.venv/bin/python"

if [[ ! -x "${VENV_PY}" ]]; then
  echo "Creating Python virtual environment at ${ROOT}/.venv..."
  python3 -m venv "${ROOT}/.venv"
  "${ROOT}/.venv/bin/pip" install -r "${ROOT}/backend/requirements.txt"
fi

echo "Starting Ishwarya Begumpet Portfolio (UI + Python API) on http://127.0.0.1:8080 ..."
cd "${ROOT}/backend"
exec env SERVE_FRONTEND=1 PORT=8080 "${VENV_PY}" app.py
