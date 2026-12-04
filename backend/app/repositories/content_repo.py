from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.content_root import ContentRoot
from app.models.content_unit import ContentUnit
from app.models.content_word import ContentWord


def list_unit_summaries(db: Session, *, library: str) -> list[dict]:
    root_counts = (
        select(
            ContentRoot.unit_id.label("unit_id"),
            func.count().label("root_count"),
        )
        .group_by(ContentRoot.unit_id)
        .subquery()
    )
    word_counts = (
        select(
            ContentRoot.unit_id.label("unit_id"),
            func.count(ContentWord.id).label("word_count"),
        )
        .join(ContentWord, ContentWord.root_id == ContentRoot.id)
        .group_by(ContentRoot.unit_id)
        .subquery()
    )
    rows = db.execute(
        select(
            ContentUnit.id,
            ContentUnit.unit_no,
            ContentUnit.title,
            ContentUnit.library,
            ContentUnit.is_published,
            func.coalesce(root_counts.c.root_count, 0),
            func.coalesce(word_counts.c.word_count, 0),
        )
        .outerjoin(root_counts, ContentUnit.id == root_counts.c.unit_id)
        .outerjoin(word_counts, ContentUnit.id == word_counts.c.unit_id)
        .where(ContentUnit.library == library)
        .order_by(ContentUnit.unit_no.asc())
    ).all()
    out: list[dict] = []
    for unit_id, unit_no, title, lib, is_published, root_count, word_count in rows:
        wc = int(word_count or 0)
        rc = int(root_count or 0)
        # IELTS uses one synthetic root; don't surface it as "roots"
        if lib == "ielts":
            rc = 0
        # 雅思：全部单元开放；韦小绿仍按「已发布且有词」解锁
        if lib == "ielts":
            unlocked = bool(is_published)
        else:
            unlocked = bool(is_published) and wc > 0
        out.append(
            {
                "id": unit_id,
                "unit_no": int(unit_no),
                "title": title,
                "library": lib,
                "unlocked": unlocked,
                "root_count": rc,
                "word_count": wc,
            }
        )
    return out


def get_unit_detail(db: Session, *, unit_id: int) -> ContentUnit | None:
    return db.scalar(
        select(ContentUnit)
        .where(ContentUnit.id == unit_id)
        .options(
            selectinload(ContentUnit.roots).selectinload(ContentRoot.words)
        )
    )


def get_unit_detail_by_library(
    db: Session, *, library: str, unit_no: int
) -> ContentUnit | None:
    return db.scalar(
        select(ContentUnit)
        .where(ContentUnit.library == library, ContentUnit.unit_no == unit_no)
        .options(
            selectinload(ContentUnit.roots).selectinload(ContentRoot.words)
        )
    )
