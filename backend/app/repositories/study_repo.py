from __future__ import annotations

from calendar import monthrange
from datetime import date, datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.answer_record import AnswerRecord
from app.models.content_root import ContentRoot
from app.models.content_unit import IELTS_ID_BASE, LIBRARY_IELTS, LIBRARY_WEIXIAOLV, ContentUnit
from app.models.content_word import ContentWord
from app.models.study_round import StudyRound
from app.models.unit_wrong_pool import UnitWrongPoolMonth, UnitWrongPoolWord

MODE_FULL = "full"
MODE_STRIKE = "strike"
MODE_SPRINT = "sprint"

# 旧五词冲刺默认 max_rounds；无 mode 字段时更大视为全量训练
SPRINT_MAX_ROUNDS = 5
# 全量模式容错：题数的 5%，向上取整。例：124 题 → 6.2 → 7
FULL_WRONG_RATIO_DEN = 20


def word_key(word: str) -> str:
    return word.strip().lower()


def infer_round_mode(mode: str | None, max_rounds: int) -> str:
    raw = (mode or "").strip().lower()
    if raw in {MODE_FULL, MODE_STRIKE, MODE_SPRINT}:
        return raw
    return MODE_SPRINT if max_rounds <= SPRINT_MAX_ROUNDS else MODE_FULL


def is_full_round(round_: StudyRound) -> bool:
    mode = infer_round_mode(getattr(round_, "mode", None), int(round_.max_rounds))
    return mode == MODE_FULL


def is_strike_round(round_: StudyRound) -> bool:
    mode = infer_round_mode(getattr(round_, "mode", None), int(round_.max_rounds))
    return mode == MODE_STRIKE


def create_round(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    max_rounds: int,
    mode: str,
    tz_offset_minutes: int = 0,
) -> StudyRound:
    row = StudyRound(
        user_id=user_id,
        unit_id=unit_id,
        max_rounds=max_rounds,
        mode=mode,
        tz_offset_minutes=tz_offset_minutes,
    )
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


def _logged_round_clause():
    """挑战记录：已结束的全量，或直击要害清池通过。"""
    return or_(
        StudyRound.mode == MODE_FULL,
        and_(
            StudyRound.mode == MODE_STRIKE,
            StudyRound.wrong_count == 0,
            StudyRound.correct_count > 0,
        ),
        and_(
            StudyRound.mode.notin_([MODE_FULL, MODE_STRIKE, MODE_SPRINT]),
            StudyRound.max_rounds > SPRINT_MAX_ROUNDS,
        ),
    )


def list_rounds_for_user(
    db: Session,
    *,
    user_id: UUID,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[tuple[StudyRound, int]], int]:
    completed = (
        StudyRound.user_id == user_id,
        StudyRound.ended_at.is_not(None),
        _logged_round_clause(),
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
    """当月通过：全量达标，或直击要害清空错题池。

    - full：wrong_count <= ceil(max_rounds * 5%)
    - strike：wrong_count == 0 且 correct_count > 0
    - 旧五词冲刺不计入
    """
    rows = list(
        db.execute(
            select(
                StudyRound.unit_id,
                StudyRound.max_rounds,
                StudyRound.wrong_count,
                StudyRound.correct_count,
                StudyRound.mode,
            ).where(
                StudyRound.user_id == user_id,
                StudyRound.ended_at.is_not(None),
                StudyRound.ended_at >= range_start,
                StudyRound.ended_at < range_end,
                StudyRound.correct_count > 0,
            )
        ).all()
    )
    full: set[int] = set()
    counts: dict[int, int] = {}
    for unit_id, max_rounds, wrong_count, correct_count, mode in rows:
        rounds = int(max_rounds)
        wrong = int(wrong_count)
        correct = int(correct_count)
        resolved = infer_round_mode(mode, rounds)
        passed = False
        if resolved == MODE_FULL and wrong <= full_wrong_tolerance(rounds):
            passed = True
        elif resolved == MODE_STRIKE and wrong == 0 and correct > 0:
            passed = True
        if not passed:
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
        StudyRound.mode == MODE_FULL,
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
            StudyRound.mode == MODE_FULL,
        )
    ) or 0
    recent = list(
        db.scalars(
            select(StudyRound)
            .where(
                StudyRound.user_id == user_id,
                StudyRound.mode == MODE_FULL,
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


def pool_month_initialized(
    db: Session, *, user_id: UUID, unit_id: int, month_key: str
) -> bool:
    row = db.scalar(
        select(UnitWrongPoolMonth.id).where(
            UnitWrongPoolMonth.user_id == user_id,
            UnitWrongPoolMonth.unit_id == unit_id,
            UnitWrongPoolMonth.month_key == month_key,
        )
    )
    return row is not None


def mark_pool_month(
    db: Session, *, user_id: UUID, unit_id: int, month_key: str
) -> None:
    if pool_month_initialized(
        db, user_id=user_id, unit_id=unit_id, month_key=month_key
    ):
        return
    db.add(
        UnitWrongPoolMonth(
            user_id=user_id, unit_id=unit_id, month_key=month_key
        )
    )
    db.commit()


def list_pool_words(
    db: Session, *, user_id: UUID, unit_id: int, month_key: str
) -> list[UnitWrongPoolWord]:
    return list(
        db.scalars(
            select(UnitWrongPoolWord)
            .where(
                UnitWrongPoolWord.user_id == user_id,
                UnitWrongPoolWord.unit_id == unit_id,
                UnitWrongPoolWord.month_key == month_key,
            )
            .order_by(UnitWrongPoolWord.created_at.asc(), UnitWrongPoolWord.word.asc())
        ).all()
    )


def add_pool_words(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    month_key: str,
    words: list[str],
) -> None:
    existing = {
        row.word_key
        for row in list_pool_words(
            db, user_id=user_id, unit_id=unit_id, month_key=month_key
        )
    }
    added = False
    for word in words:
        key = word_key(word)
        if not key or key in existing:
            continue
        db.add(
            UnitWrongPoolWord(
                user_id=user_id,
                unit_id=unit_id,
                month_key=month_key,
                word=word.strip(),
                word_key=key,
            )
        )
        existing.add(key)
        added = True
    if added:
        db.commit()


def remove_pool_word(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    month_key: str,
    word: str,
) -> None:
    key = word_key(word)
    if not key:
        return
    row = db.scalar(
        select(UnitWrongPoolWord).where(
            UnitWrongPoolWord.user_id == user_id,
            UnitWrongPoolWord.unit_id == unit_id,
            UnitWrongPoolWord.month_key == month_key,
            UnitWrongPoolWord.word_key == key,
        )
    )
    if row is None:
        return
    db.delete(row)
    db.commit()


def list_full_rounds_in_range(
    db: Session,
    *,
    user_id: UUID,
    unit_id: int,
    range_start: datetime,
    range_end: datetime,
) -> list[StudyRound]:
    rows = list(
        db.scalars(
            select(StudyRound).where(
                StudyRound.user_id == user_id,
                StudyRound.unit_id == unit_id,
                StudyRound.ended_at.is_not(None),
                StudyRound.ended_at >= range_start,
                StudyRound.ended_at < range_end,
            )
        ).all()
    )
    return [row for row in rows if is_full_round(row)]


def list_study_unit_word_keys(db: Session, *, unit_id: int) -> set[str]:
    """Current vocabulary keys for a study unit_id (IELTS is 1000+unitNo)."""
    if unit_id >= IELTS_ID_BASE:
        library = LIBRARY_IELTS
        unit_no = unit_id - IELTS_ID_BASE
    else:
        library = LIBRARY_WEIXIAOLV
        unit_no = unit_id
    rows = db.scalars(
        select(ContentWord.word)
        .join(ContentRoot, ContentRoot.id == ContentWord.root_id)
        .join(ContentUnit, ContentUnit.id == ContentRoot.unit_id)
        .where(
            ContentUnit.library == library,
            ContentUnit.unit_no == unit_no,
        )
    ).all()
    return {word_key(word) for word in rows if word_key(word)}


def prune_pool_words_not_in_unit(
    db: Session, *, user_id: UUID, unit_id: int, month_key: str
) -> None:
    allowed = list_study_unit_word_keys(db, unit_id=unit_id)
    if not allowed:
        return
    rows = list_pool_words(
        db, user_id=user_id, unit_id=unit_id, month_key=month_key
    )
    removed = False
    for row in rows:
        if row.word_key not in allowed:
            db.delete(row)
            removed = True
    if removed:
        db.commit()


def month_activity_summary(
    db: Session,
    *,
    user_id: UUID,
    range_start: datetime,
    range_end: datetime,
    tz_offset_minutes: int,
) -> dict:
    """Summarize completed full / strike rounds in [range_start, range_end)."""
    rows = list(
        db.scalars(
            select(StudyRound).where(
                StudyRound.user_id == user_id,
                StudyRound.ended_at.is_not(None),
                StudyRound.ended_at >= range_start,
                StudyRound.ended_at < range_end,
            )
        ).all()
    )
    tz = timezone(timedelta(minutes=int(tz_offset_minutes)))
    full_round_ids: list[UUID] = []
    practiced_units: set[int] = set()
    pass_counts: dict[int, int] = {}
    full_rounds = 0
    strike_clears = 0
    practice_days: set = set()
    daily_full: dict[date, int] = {}

    for row in rows:
        mode = infer_round_mode(getattr(row, "mode", None), int(row.max_rounds))
        if mode == MODE_SPRINT:
            continue
        ended = row.ended_at
        local_day = None
        if ended is not None:
            if ended.tzinfo is None:
                ended = ended.replace(tzinfo=timezone.utc)
            local_day = ended.astimezone(tz).date()
            practice_days.add(local_day)
        uid = int(row.unit_id)
        if mode == MODE_FULL:
            full_rounds += 1
            full_round_ids.append(row.id)
            practiced_units.add(uid)
            if local_day is not None:
                daily_full[local_day] = daily_full.get(local_day, 0) + 1
            if int(row.correct_count) > 0 and int(row.wrong_count) <= full_wrong_tolerance(
                int(row.max_rounds)
            ):
                pass_counts[uid] = pass_counts.get(uid, 0) + 1
        elif mode == MODE_STRIKE:
            if int(row.wrong_count) == 0 and int(row.correct_count) > 0:
                strike_clears += 1
                practiced_units.add(uid)
                pass_counts[uid] = pass_counts.get(uid, 0) + 1

    total_answers = 0
    correct_answers = 0
    if full_round_ids:
        total_answers = (
            db.scalar(
                select(func.count())
                .select_from(AnswerRecord)
                .where(
                    AnswerRecord.user_id == user_id,
                    AnswerRecord.round_id.in_(full_round_ids),
                )
            )
            or 0
        )
        correct_answers = (
            db.scalar(
                select(func.count())
                .select_from(AnswerRecord)
                .where(
                    AnswerRecord.user_id == user_id,
                    AnswerRecord.round_id.in_(full_round_ids),
                    AnswerRecord.verdict == "正确",
                )
            )
            or 0
        )
    wrong_answers = max(0, total_answers - correct_answers)
    accuracy = (correct_answers / total_answers) if total_answers else 0.0
    cleared_units = []
    for unit_id, count in sorted(pass_counts.items()):
        if unit_id >= IELTS_ID_BASE:
            library = LIBRARY_IELTS
            unit_no = unit_id - IELTS_ID_BASE
        else:
            library = LIBRARY_WEIXIAOLV
            unit_no = unit_id
        cleared_units.append(
            {
                "unit_id": unit_id,
                "unit_no": unit_no,
                "library": library,
                "pass_count": count,
            }
        )
    has_activity = bool(full_rounds or strike_clears or total_answers or practice_days)
    month_start_local = range_start.astimezone(tz)
    year = month_start_local.year
    month = month_start_local.month
    last_day = monthrange(year, month)[1]
    daily_full_rounds = [
        {
            "day": day,
            "date": date(year, month, day).isoformat(),
            "full_rounds": daily_full.get(date(year, month, day), 0),
        }
        for day in range(1, last_day + 1)
    ]
    return {
        "has_activity": has_activity,
        "cleared_unit_count": len(pass_counts),
        "pass_count": sum(pass_counts.values()),
        "repeat_cleared_unit_count": sum(1 for n in pass_counts.values() if n > 1),
        "practiced_unit_count": len(practiced_units),
        "full_rounds": full_rounds,
        "strike_clears": strike_clears,
        "total_answers": int(total_answers),
        "correct_answers": int(correct_answers),
        "wrong_answers": int(wrong_answers),
        "accuracy": round(accuracy, 4),
        "practice_days": len(practice_days),
        "cleared_units": cleared_units,
        "daily_full_rounds": daily_full_rounds,
    }


def list_completed_rounds_for_user(
    db: Session, *, user_id: UUID
) -> list[StudyRound]:
    return list(
        db.scalars(
            select(StudyRound).where(
                StudyRound.user_id == user_id,
                StudyRound.ended_at.is_not(None),
            )
        ).all()
    )


def list_wrong_words_for_rounds(
    db: Session, *, user_id: UUID, round_ids: list[UUID]
) -> list[str]:
    if not round_ids:
        return []
    rows = list(
        db.scalars(
            select(AnswerRecord)
            .where(
                AnswerRecord.user_id == user_id,
                AnswerRecord.round_id.in_(round_ids),
                AnswerRecord.verdict != "正确",
            )
            .order_by(AnswerRecord.created_at.asc())
        ).all()
    )
    words: list[str] = []
    seen: set[str] = set()
    for row in rows:
        key = word_key(row.word)
        if not key or key in seen:
            continue
        seen.add(key)
        words.append(row.word)
    return words
