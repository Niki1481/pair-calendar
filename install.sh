#!/usr/bin/env bash
set -euo pipefail

# One-command installer for Ubuntu 22.04/24.04
# - installs docker + compose plugin
# - pulls project (via git)
# - generates env/secrets
# - starts containers
# - seeds invite code/link
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/YOUR_GITHUB_USER/pair-calendar/main/install.sh | bash
#
# Optional:
#   APP_DOMAIN=yourdomain.ru curl -fsSL .../install.sh | bash

PROJECT_DIR="${HOME}/pair-calendar"
REPO_URL_DEFAULT="https://github.com/YOUR_GITHUB_USER/pair-calendar.git"

APP_DOMAIN="${APP_DOMAIN:-}"
REPO_URL="${REPO_URL:-$REPO_URL_DEFAULT}"

need_root() {
  if [[ "${EUID}" -ne 0 ]]; then
    echo "Нужно root. Запускаю через sudo..."
    exec sudo -E bash "$0"
  fi
}

install_docker() {
  if command -v docker >/dev/null 2>&1; then
    return
  fi
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg lsb-release git

  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg

  echo     "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu     $(. /etc/os-release && echo "$VERSION_CODENAME") stable"     > /etc/apt/sources.list.d/docker.list

  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable docker --now
}

clone_project() {
  if [[ -d "${PROJECT_DIR}/.git" ]]; then
    cd "${PROJECT_DIR}"
    git pull --rebase
  else
    rm -rf "${PROJECT_DIR}"
    git clone "${REPO_URL}" "${PROJECT_DIR}"
    cd "${PROJECT_DIR}"
  fi
}

gen_secret() {
  openssl rand -hex 32
}

gen_vapid() {
  docker run --rm node:20-alpine sh -lc     "npm -s i web-push@3 >/dev/null && node -e \"const webpush=require('web-push'); console.log(JSON.stringify(webpush.generateVAPIDKeys()));\""
}

write_env() {
  mkdir -p "${PROJECT_DIR}/data/db" "${PROJECT_DIR}/data/uploads" "${PROJECT_DIR}/backups"
  chown -R "${SUDO_USER:-$USER}:${SUDO_USER:-$USER}" "${PROJECT_DIR}/data" "${PROJECT_DIR}/backups" || true

  local ip
  ip="$(hostname -I | awk '{print $1}')"

  local base_url
  if [[ -n "${APP_DOMAIN}" ]]; then
    base_url="https://${APP_DOMAIN}"
  else
    base_url="http://${ip}"
  fi

  local auth_salt invite_seed
  auth_salt="$(gen_secret)"
  invite_seed="$(gen_secret)"

  local vapid_json
  vapid_json="$(gen_vapid)"
  local vapid_public vapid_private
  vapid_public="$(echo "${vapid_json}" | sed -n 's/.*"publicKey":"\([^"]*\)".*/\1/p')"
  vapid_private="$(echo "${vapid_json}" | sed -n 's/.*"privateKey":"\([^"]*\)".*/\1/p')"

  cat > "${PROJECT_DIR}/.env" <<EOF
APP_DOMAIN=${APP_DOMAIN}
BASE_URL=${base_url}

AUTH_SALT=${auth_salt}
INVITE_SEED=${invite_seed}

VAPID_PUBLIC_KEY=${vapid_public}
VAPID_PRIVATE_KEY=${vapid_private}
EOF
}

compose_up() {
  cd "${PROJECT_DIR}"
  docker compose up -d --build
}

seed_pair() {
  cd "${PROJECT_DIR}"
  echo "Жду запуск API..."
  for i in $(seq 1 60); do
    if curl -fsS "http://127.0.0.1:3000/api/health" >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done

  echo "Создаю invite code..."
  docker compose exec -T api node /app/seed/seed.js
}

print_result() {
  cd "${PROJECT_DIR}"
  # shellcheck disable=SC1091
  source "${PROJECT_DIR}/.env"

  echo ""
  echo "==================== ГОТОВО ===================="
  echo "URL приложения (PWA): ${BASE_URL}"
  echo "Если на телефоне: откройте URL → 'Добавить на экран домой'"
  echo ""
  echo "Invite code/link выведены выше (в seed)."
  echo "================================================"
  echo ""
}

main() {
  need_root
  install_docker
  clone_project
  write_env
  compose_up
  seed_pair
  print_result
}

main "$@"
