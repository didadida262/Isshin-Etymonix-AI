#!/usr/bin/env bash
# 从本机 docs/resources/汇总.docx 切分写 seed JSON，再 force 写入远程 Postgres。
# 前端通过 /api/units 读库，更新数据后无需 rebuild web。
#
# 用法：
#   ./deploy/sync-ielts-data.sh
#   ./deploy/sync-ielts-data.sh --dry-run   # 只本机解析写 seed JSON
#
# 可选环境变量：
#   DEPLOY_HOST=root@47.98.156.56
#   DEPLOY_PATH=/opt/etymonix
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HOST="${DEPLOY_HOST:-root@47.98.156.56}"
REMOTE="${DEPLOY_PATH:-/opt/etymonix}"
DOCX_LOCAL="${ROOT}/docs/resources/汇总.docx"
SEED_LOCAL="${ROOT}/backend/app/seed/ielts"
REMOTE_SEED_TMP="/tmp/etymonix-ielts-seed"
CONTAINER_SEED="/app/app/seed/ielts"
MODE="${1:-}"

if [[ ! -f "$DOCX_LOCAL" ]]; then
  echo "ERROR: missing $DOCX_LOCAL" >&2
  exit 1
fi

if [[ -x "$ROOT/backend/.venv/bin/python" ]]; then
  PY="$ROOT/backend/.venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PY="python3"
else
  echo "ERROR: need python3 (prefer backend/.venv)" >&2
  exit 1
fi

echo "==> parse local docs → backend/app/seed/ielts JSON"
cd "$ROOT/backend"
"$PY" scripts/import_ielts_from_docx.py --json-only --docx "$DOCX_LOCAL"

if [[ "$MODE" == "--dry-run" ]]; then
  echo "==> dry-run: skip remote DB write"
  exit 0
fi

echo "==> sync seed JSON → ${HOST}:${REMOTE}/backend/app/seed/ielts"
rsync -az --delete \
  --exclude '汇总.docx' \
  --exclude '*.docx' \
  "${SEED_LOCAL}/" \
  "${HOST}:${REMOTE}/backend/app/seed/ielts/"

echo "==> docker cp seed JSON into etymonix-api + force-reseed from JSON"
# Seed from local-parsed unitN.json so remote image parser lag cannot collapse
# split chapters (e.g. Chapter 5/21 → extra sequential unit cards).
ssh "${HOST}" "rm -rf '${REMOTE_SEED_TMP}' && mkdir -p '${REMOTE_SEED_TMP}' && \
  rsync -a --delete \
    --exclude '汇总.docx' --exclude '*.docx' \
    '${REMOTE}/backend/app/seed/ielts/' '${REMOTE_SEED_TMP}/' && \
  docker exec etymonix-api rm -rf '${CONTAINER_SEED}' && \
  docker cp '${REMOTE_SEED_TMP}/.' etymonix-api:'${CONTAINER_SEED}/' && \
  docker exec -w /app etymonix-api python -c \"
from app.core.database import SessionLocal
from app.seed.load_units import discover_ielts_seed_unit_nos, seed_ielts_from_json
db = SessionLocal()
try:
    nos = discover_ielts_seed_unit_nos()
    seeded = seed_ielts_from_json(db, force=True)
    print('discovered_unit_nos=', nos)
    print('seeded_unit_nos=', seeded)
finally:
    db.close()
\" && \
  rm -rf '${REMOTE_SEED_TMP}'"

echo "IELTS data sync done (docs → remote DB; UI via /api/units)."
