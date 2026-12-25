from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class UserPublic(BaseModel):
    id: UUID
    email: EmailStr
    nickname: str
    created_at: datetime
    last_sign_in_at: datetime | None = None
    has_avatar: bool = False
    avatar_updated_at: datetime | None = None

    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    nickname: str = Field(max_length=320)
