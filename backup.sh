#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${HOME}/pair-calendar"
BACKUP_DIR="${PROJECT_DIR}/backups"

if [[ "${EUID}" -ne 0 ]]; then
  exec sudo -E bash "$0" "$@"
fi

mkdir -p "${BACKUP_DIR}"
ts="$(date +%Y%m%d_%H%M%S)"
tar -czf "${BACKUP_DIR}/backup_${ts}.tar.gz" -C "${PROJECT_DIR}" data .env
echo "Backup created: ${BACKUP_DIR}/backup_${ts}.tar.gz"
