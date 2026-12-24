from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.user_word_note import UserWordNote


def list_notes_for_user(db: Session, *, user_id: UUID) -> list[UserWordNote]:
    return list(
        db.scalars(
            select(UserWordNote)
            .where(UserWordNote.user_id == user_id)
            .order_by(UserWordNote.word_key.asc())
        ).all()
    )


def get_note(
    db: Session, *, user_id: UUID, word_key: str
) -> UserWordNote | None:
    return db.scalar(
        select(UserWordNote).where(
            UserWordNote.user_id == user_id,
            UserWordNote.word_key == word_key,
        )
    )


def upsert_note(
    db: Session,
    *,
    user_id: UUID,
    word: str,
    word_key: str,
    explanation: str,
) -> UserWordNote:
    row = get_note(db, user_id=user_id, word_key=word_key)
    if row is None:
        row = UserWordNote(
            user_id=user_id,
            word=word,
            word_key=word_key,
            explanation=explanation,
        )
        db.add(row)
    else:
        row.word = word
        row.explanation = explanation
        row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return row


def delete_note(db: Session, *, user_id: UUID, word_key: str) -> bool:
    result = db.execute(
        delete(UserWordNote).where(
            UserWordNote.user_id == user_id,
            UserWordNote.word_key == word_key,
        )
    )
    db.commit()
    return bool(result.rowcount)
