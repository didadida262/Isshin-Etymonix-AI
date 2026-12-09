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
    """当天有练习且正确率 100% 的单元（study unit_id，雅思为 1000+unitNo）"""

    unit_ids: list[int]
    local_date: str
