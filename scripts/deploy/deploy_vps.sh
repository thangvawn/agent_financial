#!/usr/bin/env bash
set -euo pipefail

# Minimal-footprint Docker deployment script for 6GB RAM / 50GB ROM VPS.
# Usage: bash scripts/deploy/deploy_vps.sh [root@dv1.nodaroo.fun] [/opt/northstar]

SERVER="${1:-root@dv1.nodaroo.fun}"
REMOTE_DIR="${2:-/opt/northstar}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

echo "==> [1/5] Checking passwordless SSH to ${SERVER}..."
ssh -o BatchMode=yes -o ConnectTimeout=8 "${SERVER}" "mkdir -p ${REMOTE_DIR}"

echo "==> [2/5] Syncing minimal runtime codebase (excluding dev/docs/tests/bloat)..."
rsync -az --delete \
  --exclude '.git/' \
  --exclude '.github/' \
  --exclude '.venv/' \
  --exclude '.venv-*/' \
  --exclude '.agents/' \
  --exclude '.ai/' \
  --exclude '.codegraph/' \
  --exclude '.gemini/' \
  --exclude '.local-dev/' \
  --exclude '.vscode/' \
  --exclude '__pycache__/' \
  --exclude '*.pyc' \
  --exclude '.pytest_cache/' \
  --exclude '.DS_Store' \
  --exclude 'node_modules/' \
  --exclude 'frontend/node_modules/' \
  --exclude 'frontend/dist/' \
  --exclude 'frontend/src/__tests__/' \
  --exclude 'integrations/trading-office/ui/' \
  --exclude 'integrations/trading-office/tests/' \
  --exclude 'docs/' \
  --exclude 'tests/' \
  --exclude 'notebooks/' \
  --exclude 'output/' \
  --exclude 'plans/' \
  --exclude 'examples/' \
  --exclude 'scripts/thesis/' \
  --exclude 'Mau_report.rar' \
  --exclude 'docker-compose.override.yml' \
  --exclude 'package.json' \
  --exclude 'package-lock.json' \
  --exclude 'data/' \
  --exclude '.env' \
  "${ROOT_DIR}/" "${SERVER}:${REMOTE_DIR}/"

echo "==> [3/5] Syncing runtime data (excluding 91MB backups) & .env..."
ssh "${SERVER}" "mkdir -p ${REMOTE_DIR}/data"
rsync -az \
  --exclude 'backups/' \
  --exclude '*.wal' \
  --exclude '*.shm' \
  "${ROOT_DIR}/data/" "${SERVER}:${REMOTE_DIR}/data/"

if [ -f "${ROOT_DIR}/.env" ]; then
  rsync -az "${ROOT_DIR}/.env" "${SERVER}:${REMOTE_DIR}/.env"
  ssh "${SERVER}" "chmod 600 ${REMOTE_DIR}/.env"
fi

echo "==> [4/5] Building & starting production Docker stack on ${SERVER}..."
ssh "${SERVER}" "bash -s" <<EOF
set -euo pipefail
cd "${REMOTE_DIR}"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
  systemctl enable --now docker
fi
# Ensure at least 2GB swap on 6GB RAM VPS to prevent OOM during Docker build
if [ "\$(swapon --show | wc -l)" -eq 0 ] && [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
docker compose -f docker-compose.prod.yml up -d --build --remove-orphans
docker image prune -f
EOF

echo "==> [5/5] Verifying live health & readiness on ${SERVER}..."
ssh "${SERVER}" "for i in \$(seq 1 30); do curl -sf http://127.0.0.1:8000/ready && echo '' && exit 0; sleep 2; done; docker compose -f ${REMOTE_DIR}/docker-compose.prod.yml logs --tail=40 app; exit 1"
echo "==> Deploy succeeded: http://dv1.nodaroo.fun:8000"
