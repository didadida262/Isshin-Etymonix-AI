from __future__ import annotations

from collections.abc import AsyncIterator

from app.services import llm_client
from app.services.persona import SYSTEM_PROMPT
from app.services.text_sanitize import get_visible_streaming_text, strip_think_content


def _build_messages(
    message: str, history: list[dict[str, str]]
) -> list[dict[str, str]]:
    messages: list[dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    for item in history:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": message})
    return messages


async def run_chat(
    *,
    message: str,
    history: list[dict[str, str]],
    api_key: str,
    model: str,
    base_url: str,
) -> str:
    content = await llm_client.chat_completion(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=_build_messages(message, history),
    )
    return strip_think_content(content)


async def run_quick_test(*, api_key: str, model: str, base_url: str) -> str:
    content = await llm_client.chat_completion(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=[
            {
                "role": "user",
                "content": "请只回复 OK，不要输出其他内容，不要使用思考标签。",
            }
        ],
        temperature=0,
    )
    return strip_think_content(content)


async def stream_chat(
    *,
    message: str,
    history: list[dict[str, str]],
    api_key: str,
    model: str,
    base_url: str,
) -> AsyncIterator[str]:
    accumulated = ""
    visible_prev = ""
    async for delta in llm_client.stream_chat_completion(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=_build_messages(message, history),
    ):
        accumulated += delta
        visible = get_visible_streaming_text(accumulated)
        out = visible[len(visible_prev) :]
        visible_prev = visible
        if out:
            yield out
    final_visible = strip_think_content(accumulated)
    tail = final_visible[len(visible_prev) :]
    if tail:
        yield tail
