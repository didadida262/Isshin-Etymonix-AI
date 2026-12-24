from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.note import WordNoteListOut, WordNoteOut, WordNoteUpsert
from app.services import note_service

router = APIRouter(tags=["notes"])


@router.get("/word-notes", response_model=WordNoteListOut)
def list_word_notes(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WordNoteListOut:
    """Personal notes for the current user. Never used by judging."""
    return note_service.list_notes(db, user_id=user.id)


@router.put("/word-notes", response_model=WordNoteOut)
def upsert_word_note(
    body: WordNoteUpsert,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WordNoteOut:
    """Save the current user's own understanding of a word. Empty text clears it."""
    return note_service.save_note(db, user_id=user.id, body=body)
