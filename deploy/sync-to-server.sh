#!/usr/bin/env bash
# 本机 → 阿里云：只同步源码（不传 node_modules / .venv / dist）
# 用法：
#   ./deploy/sync-to-server.sh              # 默认同步 backend frontend deploy
#   ./deploy/sync-to-server.sh api          # 只 backend + deploy，并远程 rebuild api + 词库 reseed
#   ./deploy/sync-to-server.sh web          # frontend + deploy，rebuild web
#   ./deploy/sync-to-server.sh all          # 全量同步并 rebuild api+web + 词库 reseed
#
# 可选环境变量：
#   DEPLOY_HOST=root@47.98.156.56
#   DEPLOY_PATH=/opt/etymonix
#   SKIP_UNIT_SEED=1                        # 跳过词库 force-reseed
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

# Force-reseed content units from app/seed/uniteN.json inside api container.
remote_reseed_units() {
  if [[ "${SKIP_UNIT_SEED:-0}" == "1" ]]; then
    echo "==> skip unit reseed (SKIP_UNIT_SEED=1)"
    return 0
  fi
  echo "==> remote reseed content units"
  # wait briefly for api container after rebuild
  ssh "${HOST}" 'for i in 1 2 3 4 5 6 7 8 9 10; do
      docker exec etymonix-api python -c "print(1)" >/dev/null 2>&1 && break
      sleep 2
    done
    docker exec -w /app etymonix-api python -c "
from app.core.database import SessionLocal
from app.seed.load_units import discover_seed_unit_ids, import_and_seed_ielts, seed_default_units
db = SessionLocal()
try:
    ids = discover_seed_unit_ids()
    seed_default_units(db, force=True)
    ielts = import_and_seed_ielts(db, force=True)
    print(\"reseeded weixiaolv:\", ids)
    print(\"reseeded ielts:\", ielts.get(\"seeded_unit_nos\"), \"docx=\", ielts.get(\"docx\"))
finally:
    db.close()
"'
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
    remote_reseed_units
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
    remote_reseed_units
    ;;
  *)
    echo "用法: $0 [sync|api|web|all]"
    exit 1
    ;;
esac
