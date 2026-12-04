from __future__ import annotations

import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse

from app.core.deps import get_current_user
from app.models.user import User
from app.schemas.llm import (
    ChatReply,
    ChatRequest,
    JudgeReply,
    JudgeRequest,
    TestRequest,
)
from app.services import chat_service, judge_service, llm_client

router = APIRouter(tags=["llm"])

SSE_HEADERS = {
    "Cache-Control": "no-cache, no-transform",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def _sse(payload: dict[str, str] | str) -> str:
    if isinstance(payload, str):
        return f"data: {payload}\n\n"
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("/test", response_model=ChatReply)
async def test_llm(
    body: TestRequest,
    _user: User = Depends(get_current_user),
) -> ChatReply:
    try:
        reply = await chat_service.run_quick_test(
            api_key=body.api_key.strip(),
            model=body.model.strip(),
            base_url=body.base_url.strip(),
        )
        return ChatReply(reply=reply or "")
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc


@router.post("/chat", response_model=ChatReply)
async def chat(
    body: ChatRequest,
    _user: User = Depends(get_current_user),
) -> ChatReply:
    try:
        reply = await chat_service.run_chat(
            message=body.message.strip(),
            history=[m.model_dump() for m in body.history],
            api_key=body.api_key.strip(),
            model=body.model.strip(),
            base_url=body.base_url.strip(),
        )
        return ChatReply(reply=reply or "")
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc


@router.post("/chat/stream")
async def chat_stream(
    body: ChatRequest,
    _user: User = Depends(get_current_user),
) -> StreamingResponse:
    async def event_gen() -> AsyncIterator[str]:
        yield _sse({"content": ""})
        try:
            async for delta in chat_service.stream_chat(
                message=body.message.strip(),
                history=[m.model_dump() for m in body.history],
                api_key=body.api_key.strip(),
                model=body.model.strip(),
                base_url=body.base_url.strip(),
            ):
                if delta:
                    yield _sse({"content": delta})
            yield _sse("[DONE]")
        except Exception as exc:  # noqa: BLE001
            yield _sse({"error": str(exc)})

    return StreamingResponse(
        event_gen(), media_type="text/event-stream", headers=SSE_HEADERS
    )


@router.post("/judge", response_model=JudgeReply)
async def judge(
    body: JudgeRequest,
    _user: User = Depends(get_current_user),
) -> JudgeReply:
    try:
        result = await judge_service.run_judge(
            word=body.word.strip(),
            definition=body.definition.strip(),
            root=body.root.strip(),
            root_meaning=body.root_meaning.strip(),
            user_explanation=body.user_explanation.strip(),
            api_key=body.api_key.strip(),
            model=body.model.strip(),
            base_url=body.base_url.strip(),
            mode=body.mode,
        )
        return JudgeReply(**result)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc


@router.post("/judge/stream")
async def judge_stream(
    body: JudgeRequest,
    _user: User = Depends(get_current_user),
) -> StreamingResponse:
    async def event_gen() -> AsyncIterator[str]:
        yield _sse({"content": ""})
        accumulated = ""
        try:
            async for delta in judge_service.stream_judge(
                word=body.word.strip(),
                definition=body.definition.strip(),
                root=body.root.strip(),
                root_meaning=body.root_meaning.strip(),
                user_explanation=body.user_explanation.strip(),
                api_key=body.api_key.strip(),
                model=body.model.strip(),
                base_url=body.base_url.strip(),
                mode=body.mode,
            ):
                if delta:
                    accumulated += delta
                    yield _sse({"content": delta})
            result = judge_service.parse_judge_response(accumulated)
            yield _sse(
                {"verdict": result["verdict"], "feedback": result["feedback"]}
            )
            yield _sse("[DONE]")
        except Exception as exc:  # noqa: BLE001
            yield _sse({"error": str(exc)})

    return StreamingResponse(
        event_gen(), media_type="text/event-stream", headers=SSE_HEADERS
    )


@router.get("/models")
async def models(
    base_url: str = Query(min_length=1),
    api_key: str = Query(min_length=1),
    _user: User = Depends(get_current_user),
) -> dict:
    items = await llm_client.list_models(
        base_url=base_url.strip(), api_key=api_key.strip()
    )
    return {"data": items}
