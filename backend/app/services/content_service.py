from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories import content_repo
from app.schemas.content import (
    RootOut,
    UnitDetailOut,
    UnitListOut,
    UnitSummaryOut,
    WordOut,
)

TOTAL_SLOTS = 30


def list_units(db: Session) -> UnitListOut:
    rows = content_repo.list_unit_summaries(db)
    by_id = {r["id"]: r for r in rows}
    items: list[UnitSummaryOut] = []
    for unit_id in range(1, TOTAL_SLOTS + 1):
        if unit_id in by_id:
            items.append(UnitSummaryOut(**by_id[unit_id]))
        else:
            items.append(
                UnitSummaryOut(
                    id=unit_id,
                    title=f"Unit {unit_id}",
                    unlocked=False,
                    root_count=0,
                    word_count=0,
                )
            )
    return UnitListOut(items=items, total_slots=TOTAL_SLOTS)


def get_unit(db: Session, *, unit_id: int) -> UnitDetailOut:
    if unit_id < 1 or unit_id > TOTAL_SLOTS:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unit not found")
    unit = content_repo.get_unit_detail(db, unit_id=unit_id)
    if unit is None or not unit.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unit not found")
    roots = sorted(unit.roots, key=lambda r: r.sort_order)
    if not any(r.words for r in roots):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Unit has no content")
    return UnitDetailOut(
        id=unit.id,
        title=unit.title,
        roots=[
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
        ],
    )
