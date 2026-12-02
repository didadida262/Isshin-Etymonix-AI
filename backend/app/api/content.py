from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.content import UnitDetailOut, UnitListOut
from app.services import content_service

router = APIRouter(tags=["content"])


@router.get("/units", response_model=UnitListOut)
def list_units(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UnitListOut:
    _ = user
    return content_service.list_units(db)


@router.get("/units/{unit_id}", response_model=UnitDetailOut)
def get_unit(
    unit_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UnitDetailOut:
    _ = user
    return content_service.get_unit(db, unit_id=unit_id)
