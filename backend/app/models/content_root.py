from __future__ import annotations

import uuid

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ContentRoot(Base):
    __tablename__ = "content_roots"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("content_units.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    root: Mapped[str] = mapped_column(String(128), nullable=False)
    meaning: Mapped[str] = mapped_column(Text, nullable=False, default="")
    note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    unit = relationship("ContentUnit", back_populates="roots")
    words = relationship(
        "ContentWord",
        back_populates="root",
        cascade="all, delete-orphan",
        order_by="ContentWord.sort_order",
    )
