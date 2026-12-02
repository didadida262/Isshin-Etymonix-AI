from __future__ import annotations

from pydantic import BaseModel


class UnitSummaryOut(BaseModel):
    id: int
    title: str
    unlocked: bool
    root_count: int
    word_count: int


class UnitListOut(BaseModel):
    items: list[UnitSummaryOut]
    total_slots: int = 30


class WordOut(BaseModel):
    word: str
    definition: str


class RootOut(BaseModel):
    root: str
    meaning: str
    note: str = ""
    words: list[WordOut]


class UnitDetailOut(BaseModel):
    id: int
    title: str
    roots: list[RootOut]
