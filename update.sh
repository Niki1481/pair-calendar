#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${HOME}/pair-calendar"
DOMAIN=""

if [[ "${EUID}" -ne 0 ]]; then
  exec sudo -E bash "$0" "$@"
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain)
      DOMAIN="${2:-}"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

cd "${PROJECT_DIR}"

if [[ -n "${DOMAIN}" ]]; then
  ip="$(hostname -I | awk '{print $1}')"
  sed -i "s/^APP_DOMAIN=.*/APP_DOMAIN=${DOMAIN}/" .env || true
  sed -i "s#^BASE_URL=.*#BASE_URL=https://${DOMAIN}#" .env || true
  echo "Домен установлен: ${DOMAIN} (IP сейчас: ${ip})"
fi

git pull --rebase || true
docker compose up -d --build
echo "Update OK: $(date)"
