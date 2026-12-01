#!/usr/bin/env bash
set -euo pipefail
# Uso: ./deploy-vps.sh user@69.62.64.167
TARGET="${1:?Informe SSH: user@69.62.64.167}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
rsync -avz --delete \
  --exclude node_modules --exclude target --exclude .git \
  "$ROOT/" "$TARGET:/opt/minhacbs/"
ssh "$TARGET" 'cd /opt/minhacbs/deploy && docker compose up -d --build'
echo "Deploy enviado. Verifique https://minhacbs.com.br"