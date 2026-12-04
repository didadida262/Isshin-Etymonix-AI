#!/usr/bin/env bash
# Parse 汇总.docx → seed JSON + batch-write IELTS units (library=ielts).
# Invoked by frontend yarn predev / backend startup (via app lifespan).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="$ROOT/backend"

if [[ -x "$BACKEND/.venv/bin/python" ]]; then
  PY="$BACKEND/.venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PY="python3"
else
  echo "skip IELTS import: no python3" >&2
  exit 0
fi

cd "$BACKEND"
# Non-fatal: frontend can start even if DB is down
"$PY" scripts/import_ielts_from_docx.py "$@" || {
  echo "warn: IELTS import failed (is Postgres up / migrations applied?)" >&2
  exit 0
}
