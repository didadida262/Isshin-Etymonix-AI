from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.content import UnitDetailOut, UnitListOut
from app.services import content_service

router = APIRouter(tags=["content"])


@router.get("/units", response_model=UnitListOut)
def list_units(
    library: str = Query(default="weixiaolv"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UnitListOut:
    _ = user
    return content_service.list_units(db, library=library)


@router.get("/units/{unit_ref}", response_model=UnitDetailOut)
def get_unit(
    unit_ref: int,
    library: str = Query(default="weixiaolv"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> UnitDetailOut:
    """unit_ref is unit_no within the library (1,2,…) for both 韦小绿 and IELTS."""
    _ = user
    return content_service.get_unit(db, unit_no=unit_ref, library=library)
