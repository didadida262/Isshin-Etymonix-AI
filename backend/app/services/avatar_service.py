from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.user import User

MAX_AVATAR_BYTES = 512 * 1024


def detect_image_type(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def save_avatar(db: Session, user: User, data: bytes) -> User:
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Avatar file is empty",
        )
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Avatar must be 512KB or smaller",
        )
    content_type = detect_image_type(data)
    if content_type is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Avatar must be a JPEG, PNG, or WebP image",
        )

    user.avatar_bytes = data
    user.avatar_content_type = content_type
    user.avatar_updated_at = datetime.now(timezone.utc)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def clear_avatar(db: Session, user: User) -> User:
    user.avatar_bytes = None
    user.avatar_content_type = None
    user.avatar_updated_at = None
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def read_avatar(user: User) -> tuple[bytes, str]:
    data = user.avatar_bytes
    content_type = user.avatar_content_type
    if not data or not content_type:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Avatar not found",
        )
    return data, content_type
