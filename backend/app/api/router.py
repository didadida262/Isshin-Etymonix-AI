from fastapi import APIRouter

from app.api import auth, content, health, llm, me, notes, study

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(me.router)
api_router.include_router(llm.router)
api_router.include_router(study.router)
api_router.include_router(content.router)
api_router.include_router(notes.router)
