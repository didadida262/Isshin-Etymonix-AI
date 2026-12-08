from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

import httpx

LLM_TIMEOUT_S = 90.0
# 流式：连接/写入可短，读超时按「相邻 chunk 空闲」计，避免上游卡死拖死客户端
LLM_STREAM_TIMEOUT = httpx.Timeout(
    connect=15.0,
    read=LLM_TIMEOUT_S,
    write=30.0,
    pool=15.0,
)


def normalize_llm_base_url(url: str) -> str:
    return url.strip().rstrip("/")


def normalize_llm_error(err: Exception) -> str:
    message = str(err)
    if isinstance(err, httpx.HTTPStatusError):
        status = err.response.status_code
        body = (err.response.text or "")[:300]
        if status in (401, 403):
            return "大模型 API Key 无效或已过期，请在设置中重新填写并点击「测试」"
        return f"大模型请求失败 ({status}): {body or message}"
    if isinstance(err, httpx.TimeoutException):
        return "大模型响应超时，请重试或更换模型"
    if isinstance(err, (httpx.NetworkError, httpx.RemoteProtocolError)):
        return "大模型连接中断（可能思考时间过长或网络不稳定），请重试或换更小模型"
    if re_auth_failure(message):
        return "大模型 API Key 无效或已过期，请在设置中重新填写并点击「测试」"
    if re_timeout(message):
        return "大模型响应超时，请重试或更换模型"
    return message


def re_auth_failure(message: str) -> bool:
    import re

    return bool(
        re.search(
            r"401|未授权|MODEL_AUTHENTICATION|invalid.*api.*key|authentication",
            message,
            re.I,
        )
    )


def re_timeout(message: str) -> bool:
    import re

    return bool(re.search(r"timeout|timed out", message, re.I))


def _model_extras(model: str) -> dict[str, Any] | None:
    if "qwen" in model.lower():
        return {"chat_template_kwargs": {"enable_thinking": False}}
    return None


def _extract_message_content(data: dict[str, Any]) -> str:
    choices = data.get("choices") or []
    if not choices:
        return ""
    message = choices[0].get("message") or {}
    content = message.get("content")
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, str):
                parts.append(block)
            elif isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text") or ""))
        return "".join(parts)
    return str(content or "")


def _extract_delta_content(data: dict[str, Any]) -> str:
    choices = data.get("choices") or []
    if not choices:
        return ""
    delta = choices[0].get("delta") or {}
    content = delta.get("content")
    if isinstance(content, str) and content:
        return content
    # 少数兼容实现把正文放在 text
    text = delta.get("text")
    if isinstance(text, str) and text:
        return text
    return ""


async def chat_completion(
    *,
    base_url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    temperature: float = 0.3,
    response_format: dict[str, Any] | None = None,
    max_tokens: int | None = None,
) -> str:
    url = f"{normalize_llm_base_url(base_url)}/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "stream": False,
    }
    extras = _model_extras(model)
    if extras:
        payload.update(extras)
    if response_format:
        payload["response_format"] = response_format
    if max_tokens is not None:
        payload["max_tokens"] = max_tokens

    try:
        async with httpx.AsyncClient(timeout=LLM_TIMEOUT_S) as client:
            res = await client.post(
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            res.raise_for_status()
            return _extract_message_content(res.json())
    except Exception as exc:  # noqa: BLE001
        raise RuntimeError(normalize_llm_error(exc)) from exc


async def stream_chat_completion(
    *,
    base_url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    temperature: float = 0.3,
    max_tokens: int | None = None,
) -> AsyncIterator[str]:
    url = f"{normalize_llm_base_url(base_url)}/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "stream": True,
    }
    extras = _model_extras(model)
    if extras:
        payload.update(extras)
    if max_tokens is not None:
        payload["max_tokens"] = max_tokens

    try:
        async with httpx.AsyncClient(timeout=LLM_STREAM_TIMEOUT) as client:
            async with client.stream(
                "POST",
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=payload,
            ) as res:
                if res.status_code >= 400:
                    body = (await res.aread()).decode("utf-8", errors="replace")[:300]
                    raise httpx.HTTPStatusError(
                        f"HTTP {res.status_code}",
                        request=res.request,
                        response=httpx.Response(
                            res.status_code, text=body, request=res.request
                        ),
                    )
                async for line in res.aiter_lines():
                    if not line:
                        continue
                    if line.startswith(":"):
                        continue
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        parsed = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    delta = _extract_delta_content(parsed)
                    if delta:
                        yield delta
    except Exception as exc:  # noqa: BLE001
        if isinstance(exc, RuntimeError):
            raise
        raise RuntimeError(normalize_llm_error(exc)) from exc


async def list_models(*, base_url: str, api_key: str) -> list[dict[str, Any]]:
    url = f"{normalize_llm_base_url(base_url)}/models"
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            res = await client.get(
                url,
                headers={"Authorization": f"Bearer {api_key}"},
            )
            res.raise_for_status()
            data = res.json()
            items = data.get("data") if isinstance(data, dict) else data
            if not isinstance(items, list):
                return []
            return [i for i in items if isinstance(i, dict)]
    except Exception:  # noqa: BLE001
        return []
