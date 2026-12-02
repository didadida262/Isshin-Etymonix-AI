from __future__ import annotations

from sqlalchemy import Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ContentUnit(Base):
    __tablename__ = "content_units"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    title: Mapped[str] = mapped_column(String(64), nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    roots = relationship(
        "ContentRoot",
        back_populates="unit",
        cascade="all, delete-orphan",
        order_by="ContentRoot.sort_order",
    )
