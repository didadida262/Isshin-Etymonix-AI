from __future__ import annotations

import hashlib
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token_value,
    hash_password,
    refresh_token_expires_at,
    verify_password,
)
from app.models.user import User
from app.repositories import token_repo, user_repo
from app.schemas.auth import TokenResponse


def _hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _issue_tokens(db: Session, user: User) -> TokenResponse:
    access_token = create_access_token(
        subject=str(user.id),
        extra={"email": user.email},
    )
    refresh_raw = create_refresh_token_value()
    token_repo.create_refresh_token(
        db,
        user_id=user.id,
        token_hash=_hash_refresh_token(refresh_raw),
        expires_at=refresh_token_expires_at(),
    )
    return TokenResponse(access_token=access_token, refresh_token=refresh_raw)


def register_user(db: Session, *, email: str, password: str) -> TokenResponse:
    existing = user_repo.get_user_by_email(db, email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already registered",
        )

    user = user_repo.create_user(
        db,
        email=email,
        hashed_password=hash_password(password),
    )
    user.last_sign_in_at = datetime.now(timezone.utc)
    tokens = _issue_tokens(db, user)
    db.commit()
    db.refresh(user)
    return tokens


def login_user(db: Session, *, email: str, password: str) -> TokenResponse:
    user = user_repo.get_user_by_email(db, email)
    if user is None or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    user.last_sign_in_at = datetime.now(timezone.utc)
    tokens = _issue_tokens(db, user)
    db.commit()
    return tokens


def refresh_session(db: Session, *, refresh_token: str) -> TokenResponse:
    row = token_repo.get_refresh_token_by_hash(db, _hash_refresh_token(refresh_token))
    now = datetime.now(timezone.utc)
    if (
        row is None
        or row.revoked_at is not None
        or row.expires_at.replace(tzinfo=timezone.utc) < now
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user = user_repo.get_user_by_id(db, row.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    token_repo.revoke_refresh_token(db, row)
    tokens = _issue_tokens(db, user)
    db.commit()
    return tokens


def logout_user(db: Session, *, refresh_token: str | None) -> None:
    if not refresh_token:
        return
    row = token_repo.get_refresh_token_by_hash(db, _hash_refresh_token(refresh_token))
    if row is not None and row.revoked_at is None:
        token_repo.revoke_refresh_token(db, row)
        db.commit()
