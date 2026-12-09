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
    """Fill empty units from seed JSON; refresh IELTS only when docs/汇总.docx is present."""
    from app.seed.ielts_docx_parser import resolve_ielts_docx_path
    from app.seed.load_units import (
        DEFAULT_IELTS_DOCX_CANDIDATES,
        import_and_seed_ielts,
        seed_default_units,
    )

    has_docs_docx = resolve_ielts_docx_path(*DEFAULT_IELTS_DOCX_CANDIDATES) is not None
    db = SessionLocal()
    try:
        seed_default_units(db, force=False)
        # Local (docs present): re-parse 汇总.docx. Server image: fill-if-empty from JSON only.
        result = import_and_seed_ielts(db, force=has_docs_docx)
        logger.info(
            "startup seed: weixiaolv ok; ielts force=%s chapters=%s seeded=%s docx=%s",
            has_docs_docx,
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
