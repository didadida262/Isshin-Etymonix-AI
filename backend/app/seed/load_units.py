from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.content_root import ContentRoot
from app.models.content_unit import (
    IELTS_ID_BASE,
    LIBRARY_IELTS,
    LIBRARY_WEIXIAOLV,
    ContentUnit,
)
from app.models.content_word import ContentWord
from app.seed.ielts_docx_parser import (
    chapter_to_seed_payload,
    parse_ielts_docx,
    resolve_ielts_docx_path,
)

SEED_DIR = Path(__file__).resolve().parent
IELTS_SEED_DIR = SEED_DIR / "ielts"
REPO_ROOT = SEED_DIR.parents[2]
# Source of truth is always docs/ — never ship a copy under backend/app/seed.
DEFAULT_IELTS_DOCX_CANDIDATES = (
    REPO_ROOT / "docs" / "resources" / "汇总.docx",
)
IELTS_BATCH_SIZE = 5


def _load_json(unit_id: int) -> list[dict] | None:
    path = SEED_DIR / f"unite{unit_id}.json"
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        return None
    return data


def seed_unit_payload(
    db: Session,
    unit_id: int,
    payload: list[dict],
    *,
    force: bool = False,
    title: str | None = None,
    library: str = LIBRARY_WEIXIAOLV,
    unit_no: int | None = None,
    commit: bool = True,
) -> bool:
    """Idempotent seed from an in-memory roots payload."""
    resolved_unit_no = unit_no if unit_no is not None else unit_id
    unit = db.get(ContentUnit, unit_id)
    if unit is None:
        unit = ContentUnit(
            id=unit_id,
            library=library,
            unit_no=resolved_unit_no,
            title=title or f"Unit {resolved_unit_no}",
            is_published=True,
        )
        db.add(unit)
        db.flush()
    else:
        unit.library = library
        unit.unit_no = resolved_unit_no
        if title:
            unit.title = title
        existing = db.scalar(
            select(ContentRoot.id).where(ContentRoot.unit_id == unit_id).limit(1)
        )
        if existing is not None and not force:
            if commit:
                db.commit()
            else:
                db.flush()
            return False
        if force:
            db.execute(delete(ContentRoot).where(ContentRoot.unit_id == unit_id))
            db.flush()

    for i, item in enumerate(payload):
        root = ContentRoot(
            unit_id=unit_id,
            root=str(item.get("root") or "").strip(),
            meaning=str(item.get("rootMeaning") or "").strip(),
            note=str(item.get("rootNote") or "").strip()
            if item.get("rootNote") is not None
            else "",
            sort_order=i,
        )
        db.add(root)
        db.flush()
        words = item.get("words") or []
        for j, w in enumerate(words):
            db.add(
                ContentWord(
                    root_id=root.id,
                    word=str(w.get("word") or "").strip(),
                    definition=str(w.get("definition") or "").strip(),
                    sort_order=j,
                )
            )
    if commit:
        db.commit()
    else:
        db.flush()
    return True


def seed_unit_from_json(db: Session, unit_id: int, *, force: bool = False) -> bool:
    """Idempotent seed: skip if unit already has roots unless force=True."""
    payload = _load_json(unit_id)
    if payload is None:
        return False
    return seed_unit_payload(
        db,
        unit_id,
        payload,
        force=force,
        library=LIBRARY_WEIXIAOLV,
        unit_no=unit_id,
    )


def discover_seed_unit_ids() -> list[int]:
    ids: list[int] = []
    for path in sorted(SEED_DIR.glob("unite*.json")):
        stem = path.stem  # unite1
        if not stem.startswith("unite"):
            continue
        suffix = stem[len("unite") :]
        if suffix.isdigit():
            ids.append(int(suffix))
    return ids


def seed_default_units(db: Session, *, force: bool = False) -> None:
    for unit_id in discover_seed_unit_ids():
        seed_unit_from_json(db, unit_id, force=force)


def _write_json(path: Path, payload: list[dict] | dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def discover_ielts_seed_unit_nos() -> list[int]:
    nos: list[int] = []
    if not IELTS_SEED_DIR.is_dir():
        return nos
    for path in IELTS_SEED_DIR.glob("unit*.json"):
        stem = path.stem
        if not stem.startswith("unit"):
            continue
        suffix = stem[len("unit") :]
        if suffix.isdigit():
            nos.append(int(suffix))
    return sorted(nos)


def _load_ielts_json(unit_no: int) -> dict | None:
    path = IELTS_SEED_DIR / f"unit{unit_no}.json"
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        return None
    return data


def write_ielts_seed_from_docx(docx_path: Path) -> list[dict]:
    """Parse docx → backend/app/seed/ielts/unitN.json. Returns chapter summaries.

    Does not copy the docx into seed/; source stays under docs/resources/.
    Frontend reads units via /api/units, not these JSON files.
    """
    chapters = parse_ielts_docx(docx_path)
    IELTS_SEED_DIR.mkdir(parents=True, exist_ok=True)

    summaries: list[dict] = []
    written_nos: set[int] = set()
    for ch in chapters:
        payload = chapter_to_seed_payload(ch)
        meta = {
            "unit_no": ch.unit_no,
            "chapter_no": ch.chapter_no,
            "title": ch.title,
            "word_count": len(ch.words),
            "roots": payload,
        }
        # unit_no is unique sequential (e.g. Chapter 5/21 splits → extra units)
        _write_json(IELTS_SEED_DIR / f"unit{ch.unit_no}.json", meta)
        written_nos.add(ch.unit_no)
        summaries.append(
            {
                "unit_no": ch.unit_no,
                "chapter_no": ch.chapter_no,
                "title": ch.title,
                "word_count": len(ch.words),
            }
        )

    # Drop stale unitN.json left from previous numbering (e.g. pre-split)
    for path in IELTS_SEED_DIR.glob("unit*.json"):
        suffix = path.stem[len("unit") :]
        if suffix.isdigit() and int(suffix) not in written_nos:
            path.unlink(missing_ok=True)

    _write_json(
        IELTS_SEED_DIR / "manifest.json",
        {"chapters": summaries, "source": str(docx_path.name)},
    )
    return summaries


def seed_ielts_unit(
    db: Session,
    *,
    unit_no: int,
    title: str,
    payload: list[dict],
    force: bool = False,
    commit: bool = True,
) -> bool:
    unit_id = IELTS_ID_BASE + unit_no
    return seed_unit_payload(
        db,
        unit_id,
        payload,
        force=force,
        title=title,
        library=LIBRARY_IELTS,
        unit_no=unit_no,
        commit=commit,
    )


def prune_stale_ielts_units(db: Session, keep_nos: set[int]) -> list[int]:
    """Drop IELTS cards whose unit_no is no longer in the current seed."""
    rows = db.scalars(
        select(ContentUnit).where(ContentUnit.library == LIBRARY_IELTS)
    ).all()
    removed: list[int] = []
    for unit in rows:
        if unit.unit_no in keep_nos:
            continue
        removed.append(unit.unit_no)
        db.delete(unit)
    if removed:
        db.flush()
    return removed


def seed_ielts_from_json(
    db: Session, *, force: bool = False, batch_size: int = IELTS_BATCH_SIZE
) -> list[int]:
    """Seed IELTS units from app/seed/ielts/unitN.json in batches."""
    seeded: list[int] = []
    nos = discover_ielts_seed_unit_nos()
    for i, unit_no in enumerate(nos):
        meta = _load_ielts_json(unit_no)
        if meta is None:
            continue
        title = str(meta.get("title") or f"Unit {unit_no}")
        payload = meta.get("roots")
        if not isinstance(payload, list):
            continue
        commit = (i + 1) % batch_size == 0 or i == len(nos) - 1
        changed = seed_ielts_unit(
            db,
            unit_no=unit_no,
            title=title,
            payload=payload,
            force=force,
            commit=commit,
        )
        if changed:
            seeded.append(unit_no)
    prune_stale_ielts_units(db, set(nos))
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return seeded


def import_and_seed_ielts(
    db: Session,
    *,
    docx_path: Path | None = None,
    force: bool = True,
    batch_size: int = IELTS_BATCH_SIZE,
) -> dict:
    """
    Parse docx (when available) → JSON → batch-write DB.
    If docx missing, seed from existing unitN.json only.
    """
    resolved = resolve_ielts_docx_path(
        *(
            [docx_path]
            if docx_path is not None
            else list(DEFAULT_IELTS_DOCX_CANDIDATES)
        )
    )
    summaries: list[dict] = []
    if resolved is not None:
        summaries = write_ielts_seed_from_docx(resolved)
    seeded = seed_ielts_from_json(db, force=force, batch_size=batch_size)
    return {
        "docx": str(resolved) if resolved else None,
        "chapters": summaries or [
            {
                "chapter_no": n,
                "title": (_load_ielts_json(n) or {}).get("title"),
                "word_count": (_load_ielts_json(n) or {}).get("word_count"),
            }
            for n in discover_ielts_seed_unit_nos()
        ],
        "seeded_unit_nos": seeded,
    }
