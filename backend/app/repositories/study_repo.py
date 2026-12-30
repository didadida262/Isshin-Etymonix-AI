from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.answer_record import AnswerRecord
from app.models.study_round import StudyRound


def create_round(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    max_rounds: int,
) -> StudyRound:
    row = StudyRound(user_id=user_id, unit_id=unit_id, max_rounds=max_rounds)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_round_for_user(
    db: Session, *, round_id: UUID, user_id: UUID
) -> StudyRound | None:
    return db.scalar(
        select(StudyRound).where(
            StudyRound.id == round_id, StudyRound.user_id == user_id
        )
    )


def end_round(
    db: Session,
    *,
    round_: StudyRound,
    correct_count: int,
    wrong_count: int,
) -> StudyRound:
    round_.correct_count = correct_count
    round_.wrong_count = wrong_count
    round_.ended_at = datetime.now(timezone.utc)
    db.add(round_)
    db.commit()
    db.refresh(round_)
    return round_


def delete_round(db: Session, *, round_: StudyRound) -> None:
    db.delete(round_)
    db.commit()


def delete_incomplete_rounds_for_user(db: Session, *, user_id: UUID) -> int:
    """未结束（ended_at IS NULL）的回合一律删除，不保留半截记录。"""
    rows = list(
        db.scalars(
            select(StudyRound).where(
                StudyRound.user_id == user_id,
                StudyRound.ended_at.is_(None),
            )
        ).all()
    )
    for row in rows:
        db.delete(row)
    if rows:
        db.commit()
    return len(rows)


def count_answers_for_round(db: Session, *, round_id: UUID) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(AnswerRecord)
            .where(AnswerRecord.round_id == round_id)
        )
        or 0
    )


def create_answer(
    db: Session,
    *,
    user_id: UUID,
    round_id: UUID,
    unit_id: int,
    round_no: int,
    word: str,
    definition: str,
    root: str,
    root_meaning: str,
    user_explanation: str,
    verdict: str,
    feedback: str,
) -> AnswerRecord:
    row = AnswerRecord(
        user_id=user_id,
        round_id=round_id,
        unit_id=unit_id,
        round_no=round_no,
        word=word,
        definition=definition,
        root=root,
        root_meaning=root_meaning,
        user_explanation=user_explanation,
        verdict=verdict,
        feedback=feedback,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_rounds_for_user(
    db: Session,
    *,
    user_id: UUID,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[tuple[StudyRound, int]], int]:
    # 仅已正常结束的全量回合；五题小试牛刀和未完成回合不展示。
    completed = (
        StudyRound.user_id == user_id,
        StudyRound.ended_at.is_not(None),
        StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
    )
    total = (
        db.scalar(
            select(func.count()).select_from(StudyRound).where(*completed)
        )
        or 0
    )
    answer_count_sq = (
        select(
            AnswerRecord.round_id.label("round_id"),
            func.count().label("answer_count"),
        )
        .group_by(AnswerRecord.round_id)
        .subquery()
    )
    rows = list(
        db.execute(
            select(StudyRound, answer_count_sq.c.answer_count)
            .outerjoin(
                answer_count_sq, StudyRound.id == answer_count_sq.c.round_id
            )
            .where(*completed)
            .order_by(StudyRound.started_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )
    return [(row[0], int(row[1] or 0)) for row in rows], total


def list_answers_for_round(
    db: Session,
    *,
    user_id: UUID,
    round_id: UUID,
) -> list[AnswerRecord] | None:
    round_ = get_round_for_user(db, round_id=round_id, user_id=user_id)
    if round_ is None:
        return None
    return list(
        db.scalars(
            select(AnswerRecord)
            .where(
                AnswerRecord.round_id == round_id,
                AnswerRecord.user_id == user_id,
            )
            .order_by(AnswerRecord.round_no.asc(), AnswerRecord.created_at.asc())
        ).all()
    )


# 五词冲刺默认 max_rounds；更大视为全量训练
SPRINT_MAX_ROUNDS = 5
# 全量模式容错：题数的 5%，向上取整。例：124 题 → 6.2 → 7
FULL_WRONG_RATIO_DEN = 20


def full_wrong_tolerance(question_count: int) -> int:
    if question_count <= 0:
        return 0
    return (question_count + FULL_WRONG_RATIO_DEN - 1) // FULL_WRONG_RATIO_DEN


def list_perfect_unit_ids_in_range(
    db: Session,
    *,
    user_id: UUID,
    range_start: datetime,
    range_end: datetime,
) -> list[int]:
    """已结束全量回合：时间窗内错题不超过题数 5% 向上取整的 distinct unit_id。"""
    by_mode = list_perfect_units_by_mode_in_range(
        db,
        user_id=user_id,
        range_start=range_start,
        range_end=range_end,
    )
    return list(by_mode["full_unit_ids"])


def list_perfect_units_by_mode_in_range(
    db: Session,
    *,
    user_id: UUID,
    range_start: datetime,
    range_end: datetime,
) -> dict:
    """只统计全量通过，并记录时段内每单元通过次数。

    - 五题小试牛刀（max_rounds<=5）不计入
    - full（max_rounds>5）：wrong_count <= ceil(max_rounds * 5%)
    - unit_perfect_counts：该时段内每单元全量通过回合数
    """
    rows = list(
        db.execute(
            select(
                StudyRound.unit_id,
                StudyRound.max_rounds,
                StudyRound.wrong_count,
            ).where(
                StudyRound.user_id == user_id,
                StudyRound.ended_at.is_not(None),
                StudyRound.ended_at >= range_start,
                StudyRound.ended_at < range_end,
                StudyRound.correct_count > 0,
                StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
            )
        ).all()
    )
    full: set[int] = set()
    counts: dict[int, int] = {}
    for unit_id, max_rounds, wrong_count in rows:
        rounds = int(max_rounds)
        wrong = int(wrong_count)
        if wrong > full_wrong_tolerance(rounds):
            continue
        uid = int(unit_id)
        counts[uid] = counts.get(uid, 0) + 1
        full.add(uid)
    return {
        "sprint_unit_ids": [],
        "full_unit_ids": sorted(full),
        "unit_perfect_counts": counts,
    }


def stats_for_user(db: Session, *, user_id: UUID, recent_limit: int = 5) -> dict:
    counted_answers = (
        AnswerRecord.user_id == user_id,
        StudyRound.id == AnswerRecord.round_id,
        StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
    )
    total = db.scalar(
        select(func.count())
        .select_from(AnswerRecord)
        .join(StudyRound, StudyRound.id == AnswerRecord.round_id)
        .where(*counted_answers)
    ) or 0
    correct = db.scalar(
        select(func.count())
        .select_from(AnswerRecord)
        .join(StudyRound, StudyRound.id == AnswerRecord.round_id)
        .where(*counted_answers, AnswerRecord.verdict == "正确")
    ) or 0
    wrong = total - correct
    rounds_completed = db.scalar(
        select(func.count())
        .select_from(StudyRound)
        .where(
            StudyRound.user_id == user_id,
            StudyRound.ended_at.is_not(None),
            StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
        )
    ) or 0
    recent = list(
        db.scalars(
            select(StudyRound)
            .where(
                StudyRound.user_id == user_id,
                StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
            )
            .order_by(StudyRound.started_at.desc())
            .limit(recent_limit)
        ).all()
    )
    accuracy = (correct / total) if total else 0.0
    return {
        "total_answers": total,
        "correct_answers": correct,
        "wrong_answers": wrong,
        "accuracy": round(accuracy, 4),
        "rounds_completed": rounds_completed,
        "recent_rounds": recent,
    }
