#!/usr/bin/env python3
"""Parse docs/resources/汇总.docx → seed JSON + batch-write IELTS units to DB.

Usage:

  cd backend && source .venv/bin/activate
  python scripts/import_ielts_from_docx.py
  python scripts/import_ielts_from_docx.py --dry-run
  python scripts/import_ielts_from_docx.py --docx /path/to/汇总.docx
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

from app.core.database import SessionLocal  # noqa: E402
from app.seed.ielts_docx_parser import (  # noqa: E402
    parse_ielts_docx,
    resolve_ielts_docx_path,
)
from app.seed.load_units import (  # noqa: E402
    DEFAULT_IELTS_DOCX_CANDIDATES,
    import_and_seed_ielts,
    write_ielts_seed_from_docx,
)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Parse IELTS 汇总.docx and seed content_units (library=ielts)"
    )
    parser.add_argument(
        "--docx",
        type=Path,
        default=None,
        help="Path to 汇总.docx (default: docs/resources/汇总.docx)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse and print chapter summary only (no JSON / DB writes)",
    )
    parser.add_argument(
        "--json-only",
        action="store_true",
        help="Write seed JSON only (skip DB)",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=5,
        help="Commit every N units when writing DB (default: 5)",
    )
    args = parser.parse_args()

    docx = resolve_ielts_docx_path(
        *([args.docx] if args.docx else list(DEFAULT_IELTS_DOCX_CANDIDATES))
    )
    if docx is None:
        print(
            "ERROR: 汇总.docx not found. Tried:\n  "
            + "\n  ".join(str(p) for p in DEFAULT_IELTS_DOCX_CANDIDATES),
            file=sys.stderr,
        )
        return 1

    if args.dry_run:
        chapters = parse_ielts_docx(docx)
        print(f"Parsed {len(chapters)} chapters from {docx}")
        for ch in chapters:
            print(
                f"  Unit {ch.unit_no} (Chapter {ch.chapter_no}): "
                f"{ch.title} ({len(ch.words)} words)"
            )
        return 0

    if args.json_only:
        summaries = write_ielts_seed_from_docx(docx)
        print(json.dumps({"docx": str(docx), "chapters": summaries}, ensure_ascii=False, indent=2))
        return 0

    db = SessionLocal()
    try:
        result = import_and_seed_ielts(
            db, docx_path=docx, force=True, batch_size=args.batch_size
        )
        print(json.dumps(result, ensure_ascii=False, indent=2))
    finally:
        db.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
