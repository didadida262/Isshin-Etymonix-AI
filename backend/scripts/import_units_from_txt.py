#!/usr/bin/env python3
"""Convert docs/resources/Unite*.txt → docs/unit-json + backend/app/seed JSON.

Does NOT touch the database. Deploy (`./deploy/sync-to-server.sh api|all`)
reseeds Postgres from backend/app/seed/uniteN.json on the server.

Usage:

  cd backend && source .venv/bin/activate
  python scripts/import_units_from_txt.py
  python scripts/import_units_from_txt.py --dry-run
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.seed.txt_unit_parser import (  # noqa: E402
    discover_unit_txt_files,
    parse_unit_file,
)

DEFAULT_RESOURCES = REPO_ROOT / "docs" / "resources"
DEFAULT_JSON_OUT = REPO_ROOT / "docs" / "unit-json"
SEED_DIR = BACKEND_ROOT / "app" / "seed"


def write_json(path: Path, payload: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Convert UniteN.txt drafts into JSON (no DB)"
    )
    parser.add_argument(
        "--resources",
        type=Path,
        default=DEFAULT_RESOURCES,
        help="Directory containing Unite*.txt (default: docs/resources)",
    )
    parser.add_argument(
        "--json-out",
        type=Path,
        default=DEFAULT_JSON_OUT,
        help="Directory for generated JSON (default: docs/unit-json)",
    )
    parser.add_argument(
        "--no-seed-sync",
        action="store_true",
        help="Do not also write backend/app/seed/uniteN.json",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse and print stats only; do not write files",
    )
    args = parser.parse_args()

    resources = args.resources.resolve()
    if not resources.is_dir():
        print(f"resources dir not found: {resources}", file=sys.stderr)
        return 1

    files = discover_unit_txt_files(resources)
    if not files:
        print(f"no Unite*.txt / Unit*.txt under {resources}", file=sys.stderr)
        return 1

    parsed: list[tuple[Path, int, list[dict]]] = []
    for path in files:
        unit_id, roots = parse_unit_file(path)
        word_count = sum(len(r["words"]) for r in roots)
        print(
            f"parsed {path.name}: unit={unit_id} roots={len(roots)} words={word_count}"
        )
        parsed.append((path, unit_id, roots))

    if args.dry_run:
        print("dry-run: no files written")
        return 0

    json_out = args.json_out.resolve()
    for _path, unit_id, roots in parsed:
        out_path = json_out / f"unite{unit_id}.json"
        write_json(out_path, roots)
        print(f"wrote {out_path.relative_to(REPO_ROOT)}")
        if not args.no_seed_sync:
            seed_path = SEED_DIR / f"unite{unit_id}.json"
            write_json(seed_path, roots)
            print(f"wrote {seed_path.relative_to(REPO_ROOT)}")

    print("done (DB reseed happens on deploy via sync-to-server.sh)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
