from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class UnitWrongPoolMonth(Base):
    """Marks that this user/unit/month pool has been initialized."""

    __tablename__ = "unit_wrong_pool_months"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "unit_id",
            "month_key",
            name="uq_unit_wrong_pool_months_user_unit_month",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    unit_id: Mapped[int] = mapped_column(Integer, nullable=False)
    month_key: Mapped[str] = mapped_column(String(7), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class UnitWrongPoolWord(Base):
    """Current-month wrong-word pool for one user and unit."""

    __tablename__ = "unit_wrong_pool_words"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "unit_id",
            "month_key",
            "word_key",
            name="uq_unit_wrong_pool_words_user_unit_month_word",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    unit_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    month_key: Mapped[str] = mapped_column(String(7), nullable=False)
    word: Mapped[str] = mapped_column(String(128), nullable=False)
    word_key: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
