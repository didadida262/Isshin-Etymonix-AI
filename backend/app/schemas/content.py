from __future__ import annotations

from pydantic import BaseModel


class UnitSummaryOut(BaseModel):
    id: int
    unit_no: int
    title: str
    library: str
    unlocked: bool
    root_count: int
    word_count: int


class UnitListOut(BaseModel):
    items: list[UnitSummaryOut]
    total_slots: int = 30
    library: str = "weixiaolv"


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
    unit_no: int
    title: str
    library: str
    has_roots: bool = True
    roots: list[RootOut] = []
    words: list[WordOut] = []
