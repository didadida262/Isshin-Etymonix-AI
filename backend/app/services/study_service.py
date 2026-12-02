from __future__ import annotations

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories import study_repo
from app.schemas.study import (
    AnswerCreate,
    AnswerOut,
    SessionCreate,
    SessionEnd,
    SessionOut,
    StatsSummary,
)


def start_session(db: Session, *, user_id: UUID, body: SessionCreate) -> SessionOut:
    row = study_repo.create_session(
        db, user_id=user_id, unit_id=body.unit_id, max_rounds=body.max_rounds
    )
    return SessionOut.model_validate(row)


def finish_session(
    db: Session, *, user_id: UUID, session_id: UUID, body: SessionEnd
) -> SessionOut:
    row = study_repo.get_session_for_user(db, session_id=session_id, user_id=user_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    row = study_repo.end_session(
        db,
        session=row,
        correct_count=body.correct_count,
        wrong_count=body.wrong_count,
    )
    return SessionOut.model_validate(row)


def record_answer(db: Session, *, user_id: UUID, body: AnswerCreate) -> AnswerOut:
    session = study_repo.get_session_for_user(
        db, session_id=body.session_id, user_id=user_id
    )
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    verdict = body.verdict.strip()
    if "正确" in verdict and "错误" not in verdict:
        verdict = "正确"
    elif "错误" in verdict:
        verdict = "错误"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="verdict must be 正确 or 错误",
        )
    row = study_repo.create_answer(
        db,
        user_id=user_id,
        session_id=body.session_id,
        unit_id=body.unit_id,
        round_no=body.round_no,
        word=body.word.strip(),
        root=body.root.strip(),
        user_explanation=body.user_explanation.strip(),
        verdict=verdict,
        feedback=body.feedback.strip(),
    )
    return AnswerOut.model_validate(row)


def summary(db: Session, *, user_id: UUID) -> StatsSummary:
    data = study_repo.stats_for_user(db, user_id=user_id)
    return StatsSummary(
        total_answers=data["total_answers"],
        correct_answers=data["correct_answers"],
        wrong_answers=data["wrong_answers"],
        accuracy=data["accuracy"],
        sessions_completed=data["sessions_completed"],
        recent_sessions=[
            SessionOut.model_validate(s) for s in data["recent_sessions"]
        ],
    )
