from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories import note_repo
from app.schemas.note import NOTE_EXPLANATION_MAX, WordNoteListOut, WordNoteOut, WordNoteUpsert


def normalize_word(word: str) -> tuple[str, str]:
    display = " ".join(word.strip().split())
    if not display:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Word is required",
        )
    if len(display) > 128:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Word is too long",
        )
    return display, display.lower()


def _out(row) -> WordNoteOut:
    return WordNoteOut(
        word=row.word,
        explanation=row.explanation,
        updated_at=row.updated_at,
    )


def list_notes(db: Session, *, user_id: UUID) -> WordNoteListOut:
    rows = note_repo.list_notes_for_user(db, user_id=user_id)
    items = [_out(row) for row in rows]
    return WordNoteListOut(items=items, total=len(items))


def save_note(db: Session, *, user_id: UUID, body: WordNoteUpsert) -> WordNoteOut:
    word, word_key = normalize_word(body.word)
    explanation = body.explanation.strip()
    if len(explanation) > NOTE_EXPLANATION_MAX:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Explanation is too long",
        )
    if not explanation:
        note_repo.delete_note(db, user_id=user_id, word_key=word_key)
        return WordNoteOut(
            word=word,
            explanation="",
            updated_at=datetime.now(timezone.utc),
        )
    row = note_repo.upsert_note(
        db,
        user_id=user_id,
        word=word,
        word_key=word_key,
        explanation=explanation,
    )
    return _out(row)
