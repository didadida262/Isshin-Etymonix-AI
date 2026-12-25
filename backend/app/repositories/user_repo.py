from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == email.lower()))


def get_user_by_id(db: Session, user_id: UUID) -> User | None:
    return db.get(User, user_id)


def create_user(db: Session, *, email: str, hashed_password: str) -> User:
    normalized = email.lower()
    user = User(email=normalized, nickname=normalized, hashed_password=hashed_password)
    db.add(user)
    db.flush()
    return user
