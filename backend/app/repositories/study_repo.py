from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.answer_record import AnswerRecord
from app.models.study_session import StudySession


def create_session(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    max_rounds: int,
) -> StudySession:
    row = StudySession(user_id=user_id, unit_id=unit_id, max_rounds=max_rounds)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_session_for_user(
    db: Session, *, session_id: UUID, user_id: UUID
) -> StudySession | None:
    return db.scalar(
        select(StudySession).where(
            StudySession.id == session_id, StudySession.user_id == user_id
        )
    )


def end_session(
    db: Session,
    *,
    session: StudySession,
    correct_count: int,
    wrong_count: int,
) -> StudySession:
    session.correct_count = correct_count
    session.wrong_count = wrong_count
    session.ended_at = datetime.now(timezone.utc)
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def create_answer(
    db: Session,
    *,
    user_id: UUID,
    session_id: UUID,
    unit_id: int,
    round_no: int,
    word: str,
    root: str,
    user_explanation: str,
    verdict: str,
    feedback: str,
) -> AnswerRecord:
    row = AnswerRecord(
        user_id=user_id,
        session_id=session_id,
        unit_id=unit_id,
        round_no=round_no,
        word=word,
        root=root,
        user_explanation=user_explanation,
        verdict=verdict,
        feedback=feedback,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def stats_for_user(db: Session, *, user_id: UUID, recent_limit: int = 5) -> dict:
    total = db.scalar(
        select(func.count()).select_from(AnswerRecord).where(
            AnswerRecord.user_id == user_id
        )
    ) or 0
    correct = db.scalar(
        select(func.count())
        .select_from(AnswerRecord)
        .where(AnswerRecord.user_id == user_id, AnswerRecord.verdict == "正确")
    ) or 0
    wrong = total - correct
    sessions_completed = db.scalar(
        select(func.count())
        .select_from(StudySession)
        .where(
            StudySession.user_id == user_id, StudySession.ended_at.is_not(None)
        )
    ) or 0
    recent = list(
        db.scalars(
            select(StudySession)
            .where(StudySession.user_id == user_id)
            .order_by(StudySession.started_at.desc())
            .limit(recent_limit)
        ).all()
    )
    accuracy = (correct / total) if total else 0.0
    return {
        "total_answers": total,
        "correct_answers": correct,
        "wrong_answers": wrong,
        "accuracy": round(accuracy, 4),
        "sessions_completed": sessions_completed,
        "recent_sessions": recent,
    }
