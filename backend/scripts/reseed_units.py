#!/usr/bin/env python3
"""Force-reseed content units from backend/app/seed/uniteN.json into Postgres.

Intended to run inside the api container on the server after deploy.
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.database import SessionLocal
from app.seed.load_units import discover_seed_unit_ids, seed_default_units


def main() -> int:
    ids = discover_seed_unit_ids()
    if not ids:
        print("no unite*.json seed files found", file=sys.stderr)
        return 1
    db = SessionLocal()
    try:
        seed_default_units(db, force=True)
        print(f"reseeded units: {ids}")
    finally:
        db.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
