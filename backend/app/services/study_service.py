from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories import study_repo
from app.schemas.study import (
    AnswerCreate,
    AnswerListOut,
    AnswerOut,
    RoundCreate,
    RoundEnd,
    RoundListOut,
    RoundOut,
    MonthHistoryItemOut,
    MonthHistoryOut,
    MonthSummaryOut,
    StatsSummary,
    TodayCompletedUnitsOut,
    WrongPoolOut,
)
from app.services.wrong_words_export import build_wrong_words_doc


def _round_out(row, answer_count: int = 0) -> RoundOut:
    return RoundOut(
        id=row.id,
        unit_id=row.unit_id,
        max_rounds=row.max_rounds,
        mode=study_repo.infer_round_mode(getattr(row, "mode", None), int(row.max_rounds)),
        correct_count=row.correct_count,
        wrong_count=row.wrong_count,
        started_at=row.started_at,
        ended_at=row.ended_at,
        answer_count=answer_count,
    )


def _clamp_tz_offset(tz_offset_minutes: int) -> int:
    return max(-14 * 60, min(14 * 60, int(tz_offset_minutes)))


def _month_context(tz_offset_minutes: int) -> tuple[str, datetime, datetime]:
    offset = _clamp_tz_offset(tz_offset_minutes)
    tz = timezone(timedelta(minutes=offset))
    now_local = datetime.now(tz)
    month_start_local, month_end_local = _local_month_bounds(now_local)
    return (
        now_local.strftime("%Y-%m"),
        month_start_local.astimezone(timezone.utc),
        month_end_local.astimezone(timezone.utc),
    )


def ensure_wrong_pool(
    db: Session, *, user_id: UUID, unit_id: int, tz_offset_minutes: int
) -> tuple[str, list[str]]:
    month_key, range_start, range_end = _month_context(tz_offset_minutes)
    if not study_repo.pool_month_initialized(
        db, user_id=user_id, unit_id=unit_id, month_key=month_key
    ):
        rounds = study_repo.list_full_rounds_in_range(
            db,
            user_id=user_id,
            unit_id=unit_id,
            range_start=range_start,
            range_end=range_end,
        )
        words = study_repo.list_wrong_words_for_rounds(
            db, user_id=user_id, round_ids=[row.id for row in rounds]
        )
        study_repo.mark_pool_month(
            db, user_id=user_id, unit_id=unit_id, month_key=month_key
        )
        study_repo.add_pool_words(
            db,
            user_id=user_id,
            unit_id=unit_id,
            month_key=month_key,
            words=words,
        )
    # 词库调整后，池里可能残留已不在本单元的旧错词
    study_repo.prune_pool_words_not_in_unit(
        db, user_id=user_id, unit_id=unit_id, month_key=month_key
    )
    rows = study_repo.list_pool_words(
        db, user_id=user_id, unit_id=unit_id, month_key=month_key
    )
    return month_key, [row.word for row in rows]


def get_wrong_pool(
    db: Session, *, user_id: UUID, unit_id: int, tz_offset_minutes: int = 0
) -> WrongPoolOut:
    month_key, words = ensure_wrong_pool(
        db,
        user_id=user_id,
        unit_id=unit_id,
        tz_offset_minutes=tz_offset_minutes,
    )
    return WrongPoolOut(
        unit_id=unit_id,
        words=words,
        count=len(words),
        month_key=month_key,
    )


def start_round(db: Session, *, user_id: UUID, body: RoundCreate) -> RoundOut:
    # 开新局前清掉该用户所有未完成半截回合，避免残留答卷进历史
    study_repo.delete_incomplete_rounds_for_user(db, user_id=user_id)
    mode = study_repo.infer_round_mode(body.mode, body.max_rounds)
    tz_offset = _clamp_tz_offset(body.tz_offset_minutes)
    if mode == study_repo.MODE_STRIKE:
        _, words = ensure_wrong_pool(
            db,
            user_id=user_id,
            unit_id=body.unit_id,
            tz_offset_minutes=tz_offset,
        )
        if not words:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Wrong-word pool is empty",
            )
    row = study_repo.create_round(
        db,
        user_id=user_id,
        unit_id=body.unit_id,
        max_rounds=body.max_rounds,
        mode=mode,
        tz_offset_minutes=tz_offset,
    )
    return _round_out(row, answer_count=0)


def finish_round(
    db: Session, *, user_id: UUID, round_id: UUID, body: RoundEnd
) -> RoundOut:
    row = study_repo.get_round_for_user(db, round_id=round_id, user_id=user_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")
    row = study_repo.end_round(
        db,
        round_=row,
        correct_count=body.correct_count,
        wrong_count=body.wrong_count,
    )
    # 每次全量练习完成后入池；是否达到全量通过不影响加词。
    if study_repo.is_full_round(row):
        tz_offset = int(row.tz_offset_minutes or 0)
        month_key, _ = ensure_wrong_pool(
            db,
            user_id=user_id,
            unit_id=row.unit_id,
            tz_offset_minutes=tz_offset,
        )
        answers = study_repo.list_answers_for_round(
            db, user_id=user_id, round_id=row.id
        ) or []
        wrong_words = [
            item.word for item in answers if item.verdict != "正确"
        ]
        study_repo.add_pool_words(
            db,
            user_id=user_id,
            unit_id=row.unit_id,
            month_key=month_key,
            words=wrong_words,
        )
        study_repo.prune_pool_words_not_in_unit(
            db,
            user_id=user_id,
            unit_id=row.unit_id,
            month_key=month_key,
        )
    answer_count = study_repo.count_answers_for_round(db, round_id=row.id)
    return _round_out(row, answer_count=answer_count)


def abandon_round(db: Session, *, user_id: UUID, round_id: UUID) -> None:
    """Mid-stop: remove the round and its answers entirely (do not keep partial runs)."""
    row = study_repo.get_round_for_user(db, round_id=round_id, user_id=user_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")
    if row.ended_at is not None:
        # Already completed — leave history alone.
        return
    study_repo.delete_round(db, round_=row)


def record_answer(db: Session, *, user_id: UUID, body: AnswerCreate) -> AnswerOut:
    round_ = study_repo.get_round_for_user(
        db, round_id=body.round_id, user_id=user_id
    )
    if round_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")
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
        round_id=body.round_id,
        unit_id=body.unit_id,
        round_no=body.round_no,
        word=body.word.strip(),
        definition=body.definition.strip(),
        root=body.root.strip(),
        root_meaning=body.root_meaning.strip(),
        user_explanation=body.user_explanation.strip(),
        verdict=verdict,
        feedback=body.feedback.strip(),
    )
    if study_repo.is_strike_round(round_) and verdict == "正确":
        month_key, _ = ensure_wrong_pool(
            db,
            user_id=user_id,
            unit_id=round_.unit_id,
            tz_offset_minutes=int(round_.tz_offset_minutes or 0),
        )
        study_repo.remove_pool_word(
            db,
            user_id=user_id,
            unit_id=round_.unit_id,
            month_key=month_key,
            word=body.word,
        )
    return AnswerOut.model_validate(row)


def list_rounds(
    db: Session, *, user_id: UUID, limit: int = 50, offset: int = 0
) -> RoundListOut:
    limit = max(1, min(limit, 100))
    offset = max(0, offset)
    # 打开记录时顺带清掉未完成残留
    study_repo.delete_incomplete_rounds_for_user(db, user_id=user_id)
    rows, total = study_repo.list_rounds_for_user(
        db, user_id=user_id, limit=limit, offset=offset
    )
    return RoundListOut(
        items=[_round_out(r, answer_count=count) for r, count in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


def list_round_answers(
    db: Session, *, user_id: UUID, round_id: UUID
) -> AnswerListOut:
    rows = study_repo.list_answers_for_round(
        db, user_id=user_id, round_id=round_id
    )
    if rows is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")
    return AnswerListOut(
        items=[AnswerOut.model_validate(r) for r in rows],
        total=len(rows),
    )


def export_wrong_words_doc(
    db: Session, *, user_id: UUID, round_id: UUID, lang: str = "zh"
) -> tuple[bytes, str]:
    """Return (file_bytes, filename) for wrong answers as Word-openable .doc."""
    round_ = study_repo.get_round_for_user(db, round_id=round_id, user_id=user_id)
    if round_ is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")
    rows = study_repo.list_answers_for_round(
        db, user_id=user_id, round_id=round_id
    )
    if rows is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Round not found")

    payload, filename, count = build_wrong_words_doc(
        round_=round_, answers=rows, lang=lang
    )
    if count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No wrong answers in this round",
        )
    return payload, filename


def summary(db: Session, *, user_id: UUID) -> StatsSummary:
    data = study_repo.stats_for_user(db, user_id=user_id)
    return StatsSummary(
        total_answers=data["total_answers"],
        correct_answers=data["correct_answers"],
        wrong_answers=data["wrong_answers"],
        accuracy=data["accuracy"],
        rounds_completed=data["rounds_completed"],
        recent_rounds=[_round_out(s) for s in data["recent_rounds"]],
    )


def _previous_month_bounds(now_local: datetime) -> tuple[datetime, datetime, str]:
    """上个月 [月初, 本月初)，以及上个月 YYYY-MM。"""
    this_start, _ = _local_month_bounds(now_local)
    if this_start.month == 1:
        prev_start = this_start.replace(year=this_start.year - 1, month=12)
    else:
        prev_start = this_start.replace(month=this_start.month - 1)
    return prev_start, this_start, prev_start.strftime("%Y-%m")


def _parse_month_key(month_key: str) -> tuple[int, int]:
    raw = (month_key or "").strip()
    try:
        year_s, month_s = raw.split("-", 1)
        year = int(year_s)
        month = int(month_s)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="month_key must be YYYY-MM",
        ) from exc
    if year < 2000 or year > 2100 or month < 1 or month > 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="month_key must be YYYY-MM",
        )
    return year, month


def _month_bounds_for_key(
    month_key: str, tz: timezone
) -> tuple[datetime, datetime, str]:
    year, month = _parse_month_key(month_key)
    start = datetime(year, month, 1, tzinfo=tz)
    if month == 12:
        end = datetime(year + 1, 1, 1, tzinfo=tz)
    else:
        end = datetime(year, month + 1, 1, tzinfo=tz)
    return start, end, f"{year:04d}-{month:02d}"


def _month_summary_for_range(
    db: Session,
    *,
    user_id: UUID,
    month_key: str,
    current_month_key: str,
    range_start: datetime,
    range_end: datetime,
    tz_offset_minutes: int,
) -> MonthSummaryOut:
    data = study_repo.month_activity_summary(
        db,
        user_id=user_id,
        range_start=range_start.astimezone(timezone.utc),
        range_end=range_end.astimezone(timezone.utc),
        tz_offset_minutes=tz_offset_minutes,
    )
    return MonthSummaryOut(
        month_key=month_key,
        current_month_key=current_month_key,
        **data,
    )


def last_month_summary(
    db: Session, *, user_id: UUID, tz_offset_minutes: int = 0
) -> MonthSummaryOut:
    return month_summary(
        db, user_id=user_id, tz_offset_minutes=tz_offset_minutes, month_key=None
    )


def month_summary(
    db: Session,
    *,
    user_id: UUID,
    tz_offset_minutes: int = 0,
    month_key: str | None = None,
) -> MonthSummaryOut:
    offset = _clamp_tz_offset(tz_offset_minutes)
    tz = timezone(timedelta(minutes=offset))
    now_local = datetime.now(tz)
    current_month_key = now_local.strftime("%Y-%m")
    if month_key:
        start, end, resolved = _month_bounds_for_key(month_key, tz)
        if resolved > current_month_key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="month_key cannot be in the future",
            )
    else:
        start, end, resolved = _previous_month_bounds(now_local)
    return _month_summary_for_range(
        db,
        user_id=user_id,
        month_key=resolved,
        current_month_key=current_month_key,
        range_start=start,
        range_end=end,
        tz_offset_minutes=offset,
    )


def list_month_history(
    db: Session, *, user_id: UUID, tz_offset_minutes: int = 0
) -> MonthHistoryOut:
    offset = _clamp_tz_offset(tz_offset_minutes)
    tz = timezone(timedelta(minutes=offset))
    now_local = datetime.now(tz)
    current_month_key = now_local.strftime("%Y-%m")
    month_keys: set[str] = set()
    for row in study_repo.list_completed_rounds_for_user(db, user_id=user_id):
        mode = study_repo.infer_round_mode(
            getattr(row, "mode", None), int(row.max_rounds)
        )
        if mode == study_repo.MODE_SPRINT:
            continue
        ended = row.ended_at
        if ended is None:
            continue
        if ended.tzinfo is None:
            ended = ended.replace(tzinfo=timezone.utc)
        key = ended.astimezone(tz).strftime("%Y-%m")
        if key <= current_month_key:
            month_keys.add(key)
    items: list[MonthHistoryItemOut] = []
    for key in sorted(month_keys, reverse=True):
        summary = month_summary(
            db,
            user_id=user_id,
            tz_offset_minutes=offset,
            month_key=key,
        )
        items.append(
            MonthHistoryItemOut(
                month_key=summary.month_key,
                has_activity=summary.has_activity,
                cleared_unit_count=summary.cleared_unit_count,
                pass_count=summary.pass_count,
                practice_days=summary.practice_days,
                full_rounds=summary.full_rounds,
            )
        )
    return MonthHistoryOut(current_month_key=current_month_key, months=items)


def _local_month_bounds(now_local: datetime) -> tuple[datetime, datetime]:
    """客户端时区当月 [月初, 下月初)。"""
    month_start = now_local.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    if month_start.month == 12:
        month_end = month_start.replace(year=month_start.year + 1, month=1)
    else:
        month_end = month_start.replace(month=month_start.month + 1)
    return month_start, month_end


def today_completed_units(
    db: Session, *, user_id: UUID, tz_offset_minutes: int = 0
) -> TodayCompletedUnitsOut:
    """按客户端时区「当月」：全量达标，或直击要害清空错题池。"""
    # 与 Date.getTimezoneOffset() 相反：东八区传 +480
    offset = max(-14 * 60, min(14 * 60, int(tz_offset_minutes)))
    tz = timezone(timedelta(minutes=offset))
    now_local = datetime.now(tz)
    month_start_local, month_end_local = _local_month_bounds(now_local)
    by_mode = study_repo.list_perfect_units_by_mode_in_range(
        db,
        user_id=user_id,
        range_start=month_start_local.astimezone(timezone.utc),
        range_end=month_end_local.astimezone(timezone.utc),
    )
    full_ids = by_mode["full_unit_ids"]
    counts = by_mode.get("unit_perfect_counts") or {}
    return TodayCompletedUnitsOut(
        unit_ids=list(full_ids),
        sprint_unit_ids=[],
        full_unit_ids=full_ids,
        unit_perfect_counts={int(k): int(v) for k, v in counts.items()},
        local_date=now_local.date().isoformat(),
    )
