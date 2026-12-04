from __future__ import annotations

from sqlalchemy import Boolean, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

LIBRARY_WEIXIAOLV = "weixiaolv"
LIBRARY_IELTS = "ielts"
# IELTS chapter N → content_units.id = IELTS_ID_BASE + N (avoid colliding with 韦小绿 1..30)
IELTS_ID_BASE = 1000


class ContentUnit(Base):
    __tablename__ = "content_units"
    __table_args__ = (
        UniqueConstraint("library", "unit_no", name="uq_content_units_library_unit_no"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    library: Mapped[str] = mapped_column(
        String(32), nullable=False, default=LIBRARY_WEIXIAOLV, index=True
    )
    unit_no: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    title: Mapped[str] = mapped_column(String(64), nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    roots = relationship(
        "ContentRoot",
        back_populates="unit",
        cascade="all, delete-orphan",
        order_by="ContentRoot.sort_order",
    )
