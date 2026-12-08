from __future__ import annotations

import json
import re
from collections.abc import AsyncIterator

from app.services import llm_client
from app.services.persona import (
    JUDGE_JSON_SYSTEM,
    JUDGE_JSON_SYSTEM_WORDS,
    JUDGE_STREAM_SYSTEM,
    JUDGE_STREAM_SYSTEM_WORDS,
)
from app.services.text_sanitize import get_visible_streaming_text, strip_think_content

# 阅卷输出上限：压短释义与判定，避免长文
JUDGE_MAX_TOKENS = 220


def build_judge_prompt(
    word: str,
    definition: str,
    root: str,
    root_meaning: str,
    user_explanation: str,
    *,
    mode: str = "roots",
) -> str:
    if mode == "words" or not (root or "").strip():
        def_line = f"【参考释义】{definition}\n" if (definition or "").strip() else ""
        return (
            "请评判以下作答：\n\n"
            f"【目标单词】{word}\n"
            f"{def_line}\n"
            f"【学习者解释】\n{user_explanation}\n\n"
            "请严格按系统要求的三段结构作答：先裁决，再写标准主流释义，最后点评学习者作答。"
            "无参考释义时，请依据该词的常见准确含义评判；不要求字面一致。务必简短。"
        )
    return (
        "请评判以下作答：\n\n"
        f"【词根】{root}（{root_meaning}）\n"
        f"【目标单词】{word}\n"
        f"【标准释义】{definition}\n\n"
        f"【学习者解释】\n{user_explanation}\n\n"
        "请严格按系统要求的三段结构作答：先裁决，再写标准主流释义，最后点评学习者作答。务必简短。"
    )


def normalize_verdict(raw: str) -> str:
    text = (raw or "").strip()
    if "正确" in text and "错误" not in text:
        return "正确"
    if "错误" in text:
        return "错误"
    lower = text.lower()
    if lower in {"correct", "right", "true", "yes"}:
        return "正确"
    return "错误"


def parse_judge_response(text: str) -> dict[str, str]:
    cleaned = strip_think_content(text)
    match = re.search(r"【裁决】\s*(正确|错误)", cleaned)
    verdict = normalize_verdict(match.group(1) if match else cleaned)
    feedback = re.sub(r"【裁决】\s*(正确|错误)\s*", "", cleaned, count=1, flags=re.I)
    feedback = feedback.lstrip().strip()
    return {"verdict": verdict, "feedback": feedback or "（无评语）"}


def _parse_json_judge(text: str) -> dict[str, str] | None:
    cleaned = strip_think_content(text).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start < 0 or end <= start:
            return None
        try:
            data = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError:
            return None
    if not isinstance(data, dict):
        return None
    verdict = normalize_verdict(str(data.get("verdict") or ""))
    feedback = str(data.get("feedback") or "").strip() or "（无评语）"
    return {"verdict": verdict, "feedback": feedback}


async def run_judge(
    *,
    word: str,
    definition: str,
    root: str,
    root_meaning: str,
    user_explanation: str,
    api_key: str,
    model: str,
    base_url: str,
    mode: str = "roots",
) -> dict[str, str]:
    judge_mode = "words" if mode == "words" or not (root or "").strip() else "roots"
    prompt = build_judge_prompt(
        word,
        definition,
        root,
        root_meaning,
        user_explanation,
        mode=judge_mode,
    )
    system = JUDGE_JSON_SYSTEM_WORDS if judge_mode == "words" else JUDGE_JSON_SYSTEM
    content = await llm_client.chat_completion(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
        temperature=0.2,
        response_format={"type": "json_object"},
        max_tokens=JUDGE_MAX_TOKENS,
    )
    parsed = _parse_json_judge(content)
    if parsed:
        return parsed
    return parse_judge_response(content)


async def stream_judge(
    *,
    word: str,
    definition: str,
    root: str,
    root_meaning: str,
    user_explanation: str,
    api_key: str,
    model: str,
    base_url: str,
    mode: str = "roots",
) -> AsyncIterator[str]:
    judge_mode = "words" if mode == "words" or not (root or "").strip() else "roots"
    prompt = build_judge_prompt(
        word,
        definition,
        root,
        root_meaning,
        user_explanation,
        mode=judge_mode,
    )
    system = (
        JUDGE_STREAM_SYSTEM_WORDS if judge_mode == "words" else JUDGE_STREAM_SYSTEM
    )
    accumulated = ""
    visible_prev = ""
    async for delta in llm_client.stream_chat_completion(
        base_url=base_url,
        api_key=api_key,
        model=model,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
        temperature=0.2,
        max_tokens=JUDGE_MAX_TOKENS,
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
