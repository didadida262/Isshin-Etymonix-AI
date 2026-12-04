from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ChatMessageIn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class LlmCredentials(BaseModel):
    base_url: str = Field(min_length=1)
    api_key: str = Field(min_length=1)
    model: str = Field(min_length=1)


class ChatRequest(LlmCredentials):
    message: str = Field(min_length=1)
    history: list[ChatMessageIn] = Field(default_factory=list)


class JudgeRequest(LlmCredentials):
    word: str = Field(min_length=1)
    definition: str = ""
    root: str = ""
    root_meaning: str = ""
    user_explanation: str = Field(min_length=1)
    # roots = 词根斩；words = 雅思等无词根词库
    mode: Literal["roots", "words"] = "roots"


class TestRequest(LlmCredentials):
    pass


class ChatReply(BaseModel):
    reply: str


class JudgeReply(BaseModel):
    verdict: str
    feedback: str
