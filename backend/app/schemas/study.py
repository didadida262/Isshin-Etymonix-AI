from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class RoundCreate(BaseModel):
    unit_id: int = Field(ge=1)
    max_rounds: int = Field(default=5, ge=1, le=500)


class RoundEnd(BaseModel):
    correct_count: int = Field(ge=0)
    wrong_count: int = Field(ge=0)


class RoundOut(BaseModel):
    id: UUID
    unit_id: int
    max_rounds: int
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

    - sprint_unit_ids：五词冲刺满分（max_rounds <= 5，wrong_count == 0）
    - full_unit_ids：全量训练通过（max_rounds > 5，wrong_count <= ceil(题数 * 5%)）
    - unit_ids：二者并集（兼容旧客户端）
    - unit_perfect_counts：各单元当月通过次数（冲刺+全量合计）
    """

    unit_ids: list[int]
    sprint_unit_ids: list[int] = Field(default_factory=list)
    full_unit_ids: list[int] = Field(default_factory=list)
    unit_perfect_counts: dict[int, int] = Field(default_factory=dict)
    local_date: str
