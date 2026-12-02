#!/usr/bin/env bash
# 本机 → 阿里云：只同步源码（不传 node_modules / .venv / dist）
# 用法：
#   ./deploy/sync-to-server.sh              # 默认同步 backend frontend deploy
#   ./deploy/sync-to-server.sh api          # 只 backend + deploy，并远程 rebuild api
#   ./deploy/sync-to-server.sh web          # frontend + deploy，rebuild web
#   ./deploy/sync-to-server.sh all          # 全量同步并 rebuild api+web
#
# 可选环境变量：
#   DEPLOY_HOST=root@47.98.156.56
#   DEPLOY_PATH=/opt/etymonix
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${DEPLOY_HOST:-root@47.98.156.56}"
REMOTE="${DEPLOY_PATH:-/opt/etymonix}"
MODE="${1:-sync}"

RSYNC_EXCLUDES=(
  --exclude '.git/'
  --exclude '.venv/'
  --exclude 'node_modules/'
  --exclude '.yarn/cache/'
  --exclude 'dist/'
  --exclude '__pycache__/'
  --exclude '*.pyc'
  --exclude '.env'
  --exclude '.DS_Store'
  --exclude 'docs/'
)

sync_tree() {
  local src="$1"
  local dest="$2"
  echo "==> rsync ${src} → ${HOST}:${dest}"
  rsync -az --delete "${RSYNC_EXCLUDES[@]}" \
    "${ROOT}/${src}/" "${HOST}:${dest}/"
}

case "$MODE" in
  sync)
    sync_tree backend "${REMOTE}/backend"
    sync_tree frontend "${REMOTE}/frontend"
    sync_tree deploy "${REMOTE}/deploy"
    echo "同步完成。远程重建示例："
    echo "  ssh ${HOST} 'cd ${REMOTE}/deploy && docker compose up -d --build api web'"
    ;;
  api)
    sync_tree backend "${REMOTE}/backend"
    sync_tree deploy "${REMOTE}/deploy"
    echo "==> remote rebuild api"
    ssh "${HOST}" "cd ${REMOTE}/deploy && docker compose up -d --build api"
    ;;
  web)
    sync_tree frontend "${REMOTE}/frontend"
    sync_tree deploy "${REMOTE}/deploy"
    echo "==> remote rebuild web"
    ssh "${HOST}" "cd ${REMOTE}/deploy && docker compose up -d --build web"
    ;;
  all)
    sync_tree backend "${REMOTE}/backend"
    sync_tree frontend "${REMOTE}/frontend"
    sync_tree deploy "${REMOTE}/deploy"
    echo "==> remote rebuild api web"
    ssh "${HOST}" "cd ${REMOTE}/deploy && docker compose up -d --build api web"
    ;;
  *)
    echo "用法: $0 [sync|api|web|all]"
    exit 1
    ;;
esac
