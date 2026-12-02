from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.study import (
    AnswerCreate,
    AnswerOut,
    SessionCreate,
    SessionEnd,
    SessionOut,
    StatsSummary,
)
from app.services import study_service

router = APIRouter(tags=["study"])


@router.post("/sessions", response_model=SessionOut)
def create_session(
    body: SessionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionOut:
    return study_service.start_session(db, user_id=user.id, body=body)


@router.patch("/sessions/{session_id}", response_model=SessionOut)
def end_session(
    session_id: UUID,
    body: SessionEnd,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionOut:
    return study_service.finish_session(
        db, user_id=user.id, session_id=session_id, body=body
    )


@router.post("/answers", response_model=AnswerOut)
def create_answer(
    body: AnswerCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnswerOut:
    return study_service.record_answer(db, user_id=user.id, body=body)


@router.get("/stats/summary", response_model=StatsSummary)
def stats_summary(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> StatsSummary:
    return study_service.summary(db, user_id=user.id)
