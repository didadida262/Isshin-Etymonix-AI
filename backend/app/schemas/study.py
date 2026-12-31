from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class RoundCreate(BaseModel):
    unit_id: int = Field(ge=1)
    max_rounds: int = Field(default=5, ge=1, le=500)
    mode: str | None = Field(default=None, max_length=16, pattern="^(full|strike|sprint)$")
    tz_offset_minutes: int = Field(default=0, ge=-840, le=840)


class RoundEnd(BaseModel):
    correct_count: int = Field(ge=0)
    wrong_count: int = Field(ge=0)


class RoundOut(BaseModel):
    id: UUID
    unit_id: int
    max_rounds: int
    mode: str = "full"
    correct_count: int
    wrong_count: int
    started_at: datetime
    ended_at: datetime | None
    answer_count: int = 0

    model_config = {"from_attributes": True}


class RoundListOut(BaseModel):
    items: list[RoundOut]
    total: int
    limit: int
    offset: int


class AnswerCreate(BaseModel):
    round_id: UUID
    unit_id: int = Field(ge=1)
    round_no: int = Field(ge=1)
    word: str = Field(min_length=1, max_length=128)
    definition: str = ""
    root: str = Field(default="", max_length=128)
    root_meaning: str = ""
    user_explanation: str = Field(min_length=1)
    verdict: str = Field(min_length=1, max_length=16)
    feedback: str = ""


class AnswerOut(BaseModel):
    id: UUID
    round_id: UUID
    unit_id: int
    round_no: int
    word: str
    definition: str
    root: str
    root_meaning: str
    user_explanation: str
    verdict: str
    feedback: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AnswerListOut(BaseModel):
    items: list[AnswerOut]
    total: int


class StatsSummary(BaseModel):
    total_answers: int
    correct_answers: int
    wrong_answers: int
    accuracy: float
    rounds_completed: int
    recent_rounds: list[RoundOut]


class TodayCompletedUnitsOut(BaseModel):
    """当月通过的单元（study unit_id，雅思为 1000+unitNo）。

    - sprint_unit_ids：保留字段，五题小试牛刀不计入，始终为空
    - full_unit_ids：当月通过的单元（全量达标，或直击要害清空错题池）
    - unit_ids：与 full_unit_ids 相同（兼容旧客户端）
    - unit_perfect_counts：各单元当月通过次数（全量达标 + 直击要害清池）
    """

    unit_ids: list[int]
    sprint_unit_ids: list[int] = Field(default_factory=list)
    full_unit_ids: list[int] = Field(default_factory=list)
    unit_perfect_counts: dict[int, int] = Field(default_factory=dict)
    local_date: str


class WrongPoolOut(BaseModel):
    unit_id: int
    words: list[str]
    count: int
    month_key: str


class MonthClearedUnitOut(BaseModel):
    unit_id: int
    unit_no: int
    library: str
    pass_count: int


class MonthDayCountOut(BaseModel):
    day: int
    date: str
    full_rounds: int


class MonthSummaryOut(BaseModel):
    """客户端时区某个月的练习总结。"""

    month_key: str
    current_month_key: str
    has_activity: bool
    cleared_unit_count: int
    pass_count: int
    repeat_cleared_unit_count: int
    practiced_unit_count: int
    full_rounds: int
    strike_clears: int
    total_answers: int
    correct_answers: int
    wrong_answers: int
    accuracy: float
    practice_days: int
    cleared_units: list[MonthClearedUnitOut] = Field(default_factory=list)
    daily_full_rounds: list[MonthDayCountOut] = Field(default_factory=list)


class MonthHistoryItemOut(BaseModel):
    month_key: str
    has_activity: bool
    cleared_unit_count: int
    pass_count: int
    practice_days: int
    full_rounds: int


class MonthHistoryOut(BaseModel):
    current_month_key: str
    months: list[MonthHistoryItemOut] = Field(default_factory=list)
