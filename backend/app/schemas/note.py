from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


NOTE_EXPLANATION_MAX = 4000


class WordNoteUpsert(BaseModel):
    word: str = Field(min_length=1, max_length=128)
    explanation: str = Field(default="", max_length=NOTE_EXPLANATION_MAX)


class WordNoteOut(BaseModel):
    word: str
    explanation: str
    updated_at: datetime

    model_config = {"from_attributes": True}


class WordNoteListOut(BaseModel):
    items: list[WordNoteOut]
    total: int
