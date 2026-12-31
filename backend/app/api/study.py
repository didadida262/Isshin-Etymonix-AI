from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.study import (
    AnswerCreate,
    AnswerListOut,
    AnswerOut,
    RoundCreate,
    RoundEnd,
    RoundListOut,
    RoundOut,
    MonthHistoryOut,
    MonthSummaryOut,
    StatsSummary,
    TodayCompletedUnitsOut,
    WrongPoolOut,
)
from app.services import study_service

router = APIRouter(tags=["study"])


@router.post("/rounds", response_model=RoundOut)
def create_round(
    body: RoundCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RoundOut:
    return study_service.start_round(db, user_id=user.id, body=body)


@router.get("/rounds", response_model=RoundListOut)
def list_rounds(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RoundListOut:
    return study_service.list_rounds(
        db, user_id=user.id, limit=limit, offset=offset
    )


@router.patch("/rounds/{round_id}", response_model=RoundOut)
def end_round(
    round_id: UUID,
    body: RoundEnd,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RoundOut:
    return study_service.finish_round(
        db, user_id=user.id, round_id=round_id, body=body
    )


@router.delete("/rounds/{round_id}", status_code=204, response_class=Response)
def abandon_round(
    round_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    study_service.abandon_round(db, user_id=user.id, round_id=round_id)
    return Response(status_code=204)


@router.get("/rounds/{round_id}/answers", response_model=AnswerListOut)
def list_round_answers(
    round_id: UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnswerListOut:
    return study_service.list_round_answers(
        db, user_id=user.id, round_id=round_id
    )


@router.get("/rounds/{round_id}/wrong-words.doc")
def export_wrong_words_doc(
    round_id: UUID,
    lang: str = Query(default="zh", pattern="^(zh|en)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Response:
    """Download wrong answers for a round as a Word-openable .doc (HTML Word)."""
    payload, filename = study_service.export_wrong_words_doc(
        db, user_id=user.id, round_id=round_id, lang=lang
    )
    return Response(
        content=payload,
        media_type="application/msword",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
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


@router.get("/stats/wrong-pool", response_model=WrongPoolOut)
def wrong_pool(
    unit_id: int = Query(ge=1),
    tz_offset_minutes: int = Query(
        default=0,
        ge=-840,
        le=840,
        description="客户端本地时区相对 UTC 的分钟偏移（东八区为 480）",
    ),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WrongPoolOut:
    return study_service.get_wrong_pool(
        db,
        user_id=user.id,
        unit_id=unit_id,
        tz_offset_minutes=tz_offset_minutes,
    )


@router.get("/stats/months", response_model=MonthHistoryOut)
def month_history(
    tz_offset_minutes: int = Query(
        default=0,
        ge=-840,
        le=840,
        description="客户端本地时区相对 UTC 的分钟偏移（东八区为 480）",
    ),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MonthHistoryOut:
    """有练习记录的月份列表，窗口按客户端时区划分。"""
    return study_service.list_month_history(
        db, user_id=user.id, tz_offset_minutes=tz_offset_minutes
    )


@router.get("/stats/month-summary", response_model=MonthSummaryOut)
def month_summary(
    tz_offset_minutes: int = Query(
        default=0,
        ge=-840,
        le=840,
        description="客户端本地时区相对 UTC 的分钟偏移（东八区为 480）",
    ),
    month_key: str | None = Query(
        default=None,
        pattern=r"^\d{4}-\d{2}$",
        description="指定月份 YYYY-MM；省略则返回上个月",
    ),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MonthSummaryOut:
    """月度总结。默认上个月；传入 month_key 可查指定月。"""
    return study_service.month_summary(
        db,
        user_id=user.id,
        tz_offset_minutes=tz_offset_minutes,
        month_key=month_key,
    )


@router.get("/stats/today-completed-units", response_model=TodayCompletedUnitsOut)
def today_completed_units(
    tz_offset_minutes: int = Query(
        default=0,
        ge=-840,
        le=840,
        description="客户端本地时区相对 UTC 的分钟偏移（东八区为 480）",
    ),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> TodayCompletedUnitsOut:
    """路径名保持兼容；统计窗口为客户端时区当月。"""
    return study_service.today_completed_units(
        db, user_id=user.id, tz_offset_minutes=tz_offset_minutes
    )
