#!/usr/bin/env bash
set -euo pipefail
# Uso: ./deploy-vps.sh user@69.62.64.167
TARGET="${1:-root@69.62.64.167}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/asatobrain_deploy}"
SSH_OPTS=(-i "$SSH_KEY" -o IdentitiesOnly=yes)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
rsync -avz --delete \
  --exclude node_modules --exclude target --exclude .git \
  "$ROOT/" "$TARGET:/opt/minhacbs/"
ssh "${SSH_OPTS[@]}" "$TARGET" 'cd /opt/minhacbs && docker compose -f docker-compose.prod.yml --env-file deploy/.env.prod.local up -d'
echo "Deploy enviado. Verifique https://minhacbs.com.br"