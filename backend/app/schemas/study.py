from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class SessionCreate(BaseModel):
    unit_id: int = Field(ge=1)
    max_rounds: int = Field(default=5, ge=1, le=50)


class SessionEnd(BaseModel):
    correct_count: int = Field(ge=0)
    wrong_count: int = Field(ge=0)


class SessionOut(BaseModel):
    id: UUID
    unit_id: int
    max_rounds: int
    correct_count: int
    wrong_count: int
    started_at: datetime
    ended_at: datetime | None

    model_config = {"from_attributes": True}


class AnswerCreate(BaseModel):
    session_id: UUID
    unit_id: int = Field(ge=1)
    round_no: int = Field(ge=1)
    word: str = Field(min_length=1, max_length=128)
    root: str = Field(min_length=1, max_length=128)
    user_explanation: str = Field(min_length=1)
    verdict: str = Field(min_length=1, max_length=16)
    feedback: str = ""


class AnswerOut(BaseModel):
    id: UUID
    session_id: UUID
    unit_id: int
    round_no: int
    word: str
    root: str
    verdict: str
    feedback: str
    created_at: datetime

    model_config = {"from_attributes": True}


class StatsSummary(BaseModel):
    total_answers: int
    correct_answers: int
    wrong_answers: int
    accuracy: float
    sessions_completed: int
    recent_sessions: list[SessionOut]
