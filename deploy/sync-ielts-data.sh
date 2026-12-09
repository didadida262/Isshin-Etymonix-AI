#!/usr/bin/env bash
# 从本机 docs/resources/汇总.docx 切分并 force 写入远程 Postgres。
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
REMOTE_TMP="/tmp/etymonix-ielts-汇总.docx"
CONTAINER_TMP="/tmp/etymonix-ielts-汇总.docx"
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

echo "==> upload docx → ${HOST}:${REMOTE_TMP}"
rsync -az "$DOCX_LOCAL" "${HOST}:${REMOTE_TMP}"

echo "==> docker cp into etymonix-api + force-reseed IELTS DB"
ssh "${HOST}" "docker cp '${REMOTE_TMP}' etymonix-api:'${CONTAINER_TMP}' && \
  docker exec -w /app etymonix-api python -c \"
from pathlib import Path
from app.core.database import SessionLocal
from app.seed.load_units import import_and_seed_ielts
db = SessionLocal()
try:
    result = import_and_seed_ielts(db, docx_path=Path('${CONTAINER_TMP}'), force=True)
    print('seeded_unit_nos=', result.get('seeded_unit_nos'))
    print('docx=', result.get('docx'))
    print('chapters=', len(result.get('chapters') or []))
finally:
    db.close()
\" && \
  docker exec etymonix-api rm -f '${CONTAINER_TMP}' && \
  rm -f '${REMOTE_TMP}'"

echo "==> sync backend seed JSON → ${HOST}:${REMOTE}/backend/app/seed/ielts"
rsync -az --delete \
  --exclude '汇总.docx' \
  --exclude '*.docx' \
  "${ROOT}/backend/app/seed/ielts/" \
  "${HOST}:${REMOTE}/backend/app/seed/ielts/"

echo "IELTS data sync done (docs → remote DB; UI via /api/units)."
