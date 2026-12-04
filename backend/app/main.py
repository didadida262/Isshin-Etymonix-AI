from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import get_settings
from app.core.database import SessionLocal

logger = logging.getLogger("etymonix")
settings = get_settings()


def _run_startup_seed() -> None:
    """Parse IELTS docx (if present) and seed both libraries into Postgres."""
    from app.seed.load_units import import_and_seed_ielts, seed_default_units

    db = SessionLocal()
    try:
        seed_default_units(db, force=False)
        result = import_and_seed_ielts(db, force=True)
        logger.info(
            "startup seed: weixiaolv ok; ielts chapters=%s seeded=%s docx=%s",
            len(result.get("chapters") or []),
            result.get("seeded_unit_nos"),
            result.get("docx"),
        )
    except Exception:
        logger.exception("startup seed failed (API still starts)")
        db.rollback()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _run_startup_seed()
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api")
