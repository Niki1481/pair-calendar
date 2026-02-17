#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${HOME}/pair-calendar"

if [[ "${EUID}" -ne 0 ]]; then
  exec sudo -E bash "$0" "$@"
fi

cd "${PROJECT_DIR}"
git pull --rebase
docker compose up -d --build
echo "Deploy OK: $(date)"
