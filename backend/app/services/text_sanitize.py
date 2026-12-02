from __future__ import annotations

import re

_THINK_BLOCK = re.compile(
    r"<think(?:ing)?\s*>[\s\S]*?</think(?:ing)?\s*>", re.IGNORECASE
)
_THINK_OPEN_TAIL = re.compile(r"<think(?:ing)?\s*>[\s\S]*$", re.IGNORECASE)
_THINK_CLOSE = re.compile(r"</think(?:ing)?\s*>", re.IGNORECASE)


def strip_think_content(text: str) -> str:
    if not text:
        return ""
    cleaned = _THINK_BLOCK.sub("", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def get_visible_streaming_text(accumulated: str) -> str:
    if not accumulated:
        return ""
    visible = _THINK_BLOCK.sub("", accumulated)
    visible = _THINK_OPEN_TAIL.sub("", visible)
    visible = _THINK_CLOSE.sub("", visible)
    return re.sub(r"\n{3,}", "\n\n", visible)
