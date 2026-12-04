from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.content_unit import LIBRARY_IELTS, LIBRARY_WEIXIAOLV
from app.repositories import content_repo
from app.schemas.content import (
    RootOut,
    UnitDetailOut,
    UnitListOut,
    UnitSummaryOut,
    WordOut,
)

TOTAL_SLOTS_WEIXIAOLV = 30
VALID_LIBRARIES = {LIBRARY_WEIXIAOLV, LIBRARY_IELTS}


def _normalize_library(library: str | None) -> str:
    lib = (library or LIBRARY_WEIXIAOLV).strip().lower()
    if lib in {"etymonix", "roots", "root"}:
        lib = LIBRARY_WEIXIAOLV
    if lib not in VALID_LIBRARIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown library: {library}",
        )
    return lib


def list_units(db: Session, *, library: str | None = None) -> UnitListOut:
    lib = _normalize_library(library)
    rows = content_repo.list_unit_summaries(db, library=lib)
    by_no = {r["unit_no"]: r for r in rows}

    if lib == LIBRARY_WEIXIAOLV:
        items: list[UnitSummaryOut] = []
        for unit_no in range(1, TOTAL_SLOTS_WEIXIAOLV + 1):
            if unit_no in by_no:
                items.append(UnitSummaryOut(**by_no[unit_no]))
            else:
                items.append(
                    UnitSummaryOut(
                        id=unit_no,
                        unit_no=unit_no,
                        title=f"Unit {unit_no}",
                        library=lib,
                        unlocked=False,
                        root_count=0,
                        word_count=0,
                    )
                )
        return UnitListOut(
            items=items, total_slots=TOTAL_SLOTS_WEIXIAOLV, library=lib
        )

    items = [UnitSummaryOut(**r) for r in rows]
    return UnitListOut(items=items, total_slots=len(items), library=lib)


def _flatten_words(unit) -> list[WordOut]:
    words: list[WordOut] = []
    for root in sorted(unit.roots, key=lambda r: r.sort_order):
        for w in sorted(root.words, key=lambda x: x.sort_order):
            words.append(WordOut(word=w.word, definition=w.definition))
    return words


def get_unit(
    db: Session,
    *,
    unit_id: int | None = None,
    unit_no: int | None = None,
    library: str | None = None,
) -> UnitDetailOut:
    lib = _normalize_library(library)

    if unit_no is not None:
        unit = content_repo.get_unit_detail_by_library(
            db, library=lib, unit_no=unit_no
        )
    elif unit_id is not None:
        unit = content_repo.get_unit_detail(db, unit_id=unit_id)
        if unit is not None and unit.library != lib:
            # allow fetching by absolute id when library matches
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Unit not found"
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="unit_id or unit_no required",
        )

    if unit is None or not unit.is_published:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Unit not found"
        )

    flat_words = _flatten_words(unit)
    if not flat_words:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Unit has no content"
        )

    has_roots = unit.library == LIBRARY_WEIXIAOLV
    roots_out: list[RootOut] = []
    if has_roots:
        roots = sorted(unit.roots, key=lambda r: r.sort_order)
        roots_out = [
            RootOut(
                root=r.root,
                meaning=r.meaning,
                note=r.note or "",
                words=[
                    WordOut(word=w.word, definition=w.definition)
                    for w in sorted(r.words, key=lambda x: x.sort_order)
                ],
            )
            for r in roots
            if r.words
        ]

    return UnitDetailOut(
        id=unit.id,
        unit_no=unit.unit_no,
        title=unit.title,
        library=unit.library,
        has_roots=has_roots,
        roots=roots_out,
        words=flat_words if not has_roots else [],
    )
