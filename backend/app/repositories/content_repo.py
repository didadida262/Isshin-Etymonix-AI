from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.content_root import ContentRoot
from app.models.content_unit import ContentUnit
from app.models.content_word import ContentWord


def list_unit_summaries(db: Session) -> list[dict]:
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
            ContentUnit.title,
            ContentUnit.is_published,
            func.coalesce(root_counts.c.root_count, 0),
            func.coalesce(word_counts.c.word_count, 0),
        )
        .outerjoin(root_counts, ContentUnit.id == root_counts.c.unit_id)
        .outerjoin(word_counts, ContentUnit.id == word_counts.c.unit_id)
        .order_by(ContentUnit.id.asc())
    ).all()
    out: list[dict] = []
    for unit_id, title, is_published, root_count, word_count in rows:
        wc = int(word_count or 0)
        rc = int(root_count or 0)
        out.append(
            {
                "id": unit_id,
                "title": title,
                "unlocked": bool(is_published) and wc > 0,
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
