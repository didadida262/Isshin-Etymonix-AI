from fastapi import APIRouter, Depends, File, Response, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.user import UserPublic, UserUpdate
from app.services import avatar_service

router = APIRouter(tags=["me"])


def _public_user(user: User) -> UserPublic:
    return UserPublic(
        id=user.id,
        email=user.email,
        nickname=user.display_nickname,
        created_at=user.created_at,
        last_sign_in_at=user.last_sign_in_at,
        has_avatar=user.has_avatar,
        avatar_updated_at=user.avatar_updated_at,
    )


@router.get("/me", response_model=UserPublic)
def read_me(current_user: User = Depends(get_current_user)) -> UserPublic:
    return _public_user(current_user)


@router.patch("/me", response_model=UserPublic)
def update_me(
    body: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPublic:
    nickname = body.nickname.strip() or current_user.email
    current_user.nickname = nickname
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return _public_user(current_user)


@router.get("/me/avatar")
def read_my_avatar(current_user: User = Depends(get_current_user)) -> Response:
    data, content_type = avatar_service.read_avatar(current_user)
    return Response(
        content=data,
        media_type=content_type,
        headers={"Cache-Control": "private, max-age=0, must-revalidate"},
    )


@router.put("/me/avatar", response_model=UserPublic)
async def upload_my_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPublic:
    data = await file.read()
    return _public_user(avatar_service.save_avatar(db, current_user, data))


@router.delete("/me/avatar", response_model=UserPublic)
def delete_my_avatar(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPublic:
    return _public_user(avatar_service.clear_avatar(db, current_user))
